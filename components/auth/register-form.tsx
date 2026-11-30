"use client"

import { startTransition, useActionState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { registerAction } from "@/lib/actions/auth"
import {
  INITIAL_AUTH_STATE,
  registerSchema,
  type RegisterValues,
} from "@/lib/validators/auth"
import { ErrorBanner } from "@/components/layout/error-state"
import { FieldError } from "@/components/layout/field-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const PASSWORD_RULES = "At least 8 characters, with one letter and one number."

/**
 * Design.md §26.1 — register: full name, email, optional roll number,
 * password + confirm. The role is never a field: the database trigger always
 * creates `student` (PRD §20).
 */
export function RegisterForm() {
  const [state, action, isPending] = useActionState(
    registerAction,
    INITIAL_AUTH_STATE
  )
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
  })

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData()
    formData.set("fullName", values.fullName)
    formData.set("email", values.email)
    formData.set("rollNo", values.rollNo)
    formData.set("password", values.password)
    formData.set("confirmPassword", values.confirmPassword)
    startTransition(() => action(formData))
  })

  const serverError = (field: string) =>
    errors[field as keyof RegisterValues]?.message ?? state.fieldErrors?.[field]

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Create your account</h1>
        <p className="text-body text-ink-500">
          One account for every complaint you file.
        </p>
      </div>

      <form noValidate className="flex flex-col gap-5" onSubmit={onSubmit}>
        {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
        {state.message ? (
          <ErrorBanner className="bg-brand-50 text-brand-700">
            {state.message}
          </ErrorBanner>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            className="h-11"
            aria-invalid={serverError("fullName") ? true : undefined}
            aria-describedby={serverError("fullName") ? "fullName-error" : undefined}
            {...register("fullName")}
          />
          <FieldError id="fullName-error">{serverError("fullName")}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-11"
            aria-invalid={serverError("email") ? true : undefined}
            aria-describedby={serverError("email") ? "email-error" : undefined}
            {...register("email")}
          />
          <FieldError id="email-error">{serverError("email")}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rollNo">Roll number (optional)</Label>
          <Input
            id="rollNo"
            type="text"
            autoComplete="off"
            className="h-11"
            aria-invalid={serverError("rollNo") ? true : undefined}
            aria-describedby={serverError("rollNo") ? "rollNo-error" : undefined}
            {...register("rollNo")}
          />
          <FieldError id="rollNo-error">{serverError("rollNo")}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-11"
            aria-invalid={serverError("password") ? true : undefined}
            aria-describedby={
              serverError("password") ? "password-error" : "password-help"
            }
            {...register("password")}
          />
          <FieldError id="password-error">{serverError("password")}</FieldError>
          {serverError("password") ? null : (
            <p id="password-help" className="text-meta text-ink-500">
              {PASSWORD_RULES}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="h-11"
            aria-invalid={serverError("confirmPassword") ? true : undefined}
            aria-describedby={
              serverError("confirmPassword") ? "confirmPassword-error" : undefined
            }
            {...register("confirmPassword")}
          />
          <FieldError id="confirmPassword-error">
            {serverError("confirmPassword")}
          </FieldError>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isPending}
          aria-busy={isPending}
        >
          {isPending ? "Creating account…" : "Create account"}
        </Button>

        <p className="text-meta text-ink-500">
          Complaints are visible only to you and college administrators.
        </p>
      </form>

      <p className="text-body text-ink-500">
        Already registered?{" "}
        <Link href="/login" className="rounded-sm text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
