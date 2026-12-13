"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { z } from "zod"

import { createClient } from "@/lib/supabase/server"
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type AuthState,
} from "@/lib/validators/auth"

/** First Zod message per field, so the banner and inline fields agree. */
function fieldErrors(result: { error: z.ZodError }): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form")
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}

export async function loginAction(
  _previous: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed),
    }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
  })

  // One generic message for wrong email, wrong password and unknown accounts:
  // the login page must not reveal which addresses are registered.
  if (error) return { error: "Email or password is incorrect." }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active, role")
    .eq("id", data.user.id)
    .maybeSingle()

  if (!profile?.is_active) {
    await supabase.auth.signOut()
    return {
      error: "This account is inactive. Contact CampusCare support.",
    }
  }

  // One login page for both roles; the database decides the destination.
  // The client never supplies or sees a role selector.
  redirect(profile.role === "admin" ? "/admin" : "/dashboard")
}

export async function registerAction(
  _previous: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    rollNo: formData.get("rollNo") ?? "",
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed),
    }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
    options: {
      // The signup trigger writes profiles.role = 'student' regardless of
      // anything the client sends. Only display data is passed here.
      data: {
        full_name: parsed.data.fullName.trim(),
        roll_no: parsed.data.rollNo.trim() || null,
      },
    },
  })

  if (error) {
    // Surface the one failure the user can actually act on (Supabase's
    // built-in email sender is rate-limited); everything else keeps the
    // generic message so the form never reveals whether an email exists.
    if (error.status === 429 || error.code === "over_email_send_rate_limit") {
      return {
        error:
          "Too many sign-up attempts. Wait a few minutes before trying again.",
      }
    }
    // profiles.roll_no is UNIQUE (Architecture.md §schema, 00002_schema.sql);
    // a duplicate makes the signup trigger abort and GoTrue returns 500
    // "Database error saving new user" — the only actionable cause at this
    // point, so say so without probing whether a roll number exists.
    if (error.status === 500 || error.code === "unexpected_failure") {
      return {
        error:
          "Could not create the account. If you entered a roll number, it may already be registered — try a different one or leave it blank.",
      }
    }
    return { error: "Could not create the account. Try a different email." }
  }

  if (data.session) redirect("/dashboard")

  // Email confirmation is enabled on the project: no session yet, but the
  // auth user and its student profile have been created.
  return {
    message:
      "Account created. Confirm your email, then sign in to continue.",
  }
}

/**
 * Password reset request. The response is deliberately identical whether or
 * not the email exists, so the form cannot be used to enumerate accounts.
 */
export async function requestPasswordResetAction(
  _previous: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") })
  if (!parsed.success) {
    return { error: "Enter a valid email address." }
  }

  const requestHeaders = await headers()
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host")
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "development" ? "http" : "https")
  const origin = host
    ? `${protocol}://${host}`
    : process.env.NODE_ENV === "development"
      ? "http://localhost:3000"
      : "https://clever-chaja-c8237b.netlify.app"
  const email = parsed.data.email.trim().toLowerCase()
  const redirectTo = `${origin}/reset-password`

  const supabase = await createClient()
  let error: { status?: number; code?: string; message: string } | null = null
  try {
    error = (
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      })
    ).error
  } catch (caught) {
    error = {
      code: "request_failed",
      message: caught instanceof Error ? caught.message : "Unknown error",
    }
  }

  if (error) {
    console.error("[auth] Supabase password-reset email request failed", {
      status: error.status,
      code: error.code,
      message: error.message,
    })
    const devRequestDiagnostic = `Password-reset email request failed (${error.code ?? error.status}): ${error.message}`
    if (error.status === 429 || error.code === "over_email_send_rate_limit") {
      return {
        error: "Too many reset requests. Wait a few minutes and try again.",
        ...(process.env.NODE_ENV === "development"
          ? { devDiagnostic: devRequestDiagnostic }
          : {}),
      }
    }
    return {
      error:
        "Couldn't send the reset email. If this keeps happening, contact CampusCare support.",
      ...(process.env.NODE_ENV === "development"
        ? { devDiagnostic: devRequestDiagnostic }
        : {}),
    }
  }
  return { message: "If that email is registered, a reset link is on its way." }
}

/** Sets a new password from the recovery link (the session is already verified). */
export async function resetPasswordAction(
  _previous: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse({
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the fields and try again." }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return { error: "Open the reset link from your email before setting a new password." }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword })
  if (error) return { error: "Your password could not be changed. Try again." }
  return { message: "Password updated. You can sign in with your new password." }
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}
