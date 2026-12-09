import { z } from "zod"

/**
 * Shared auth schemas — used by the client forms now (2.6) and re-parsed in
 * the Server Actions (2.12). Rules from PRD.md §22:
 * password ≥ 8 chars, containing a letter and a number; names 2–80;
 * roll number optional, 3–20 when present.
 */

export const emailField = z.email("Enter a valid email address.")

export const passwordField = z
  .string()
  .min(8, "Use at least 8 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/\d/, "Include at least one number.")

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password."),
})

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name (at least 2 characters).")
      .max(80, "Keep your name under 80 characters."),
    email: emailField,
    rollNo: z
      .string()
      .trim()
      .max(20, "Keep the roll number under 20 characters.")
      .refine((value) => value === "" || value.length >= 3, {
        message: "Roll numbers are at least 3 characters.",
      }),
    password: passwordField,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>

/** Shared state shape for useActionState on both auth forms. */
export type AuthState = {
  error?: string
  message?: string
  fieldErrors?: Record<string, string>
  devDiagnostic?: string
}

export const INITIAL_AUTH_STATE: AuthState = {}

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(80, "Keep your name under 80 characters."),
  department: z
    .string()
    .trim()
    .max(80, "Keep the department under 80 characters.")
    .optional(),
  rollNo: z
    .string()
    .trim()
    .max(20, "Keep the enrollment number under 20 characters.")
    .refine((value) => value === "" || value.length >= 3, {
      message: "Enrollment numbers are at least 3 characters.",
    })
    .optional(),
})

export const forgotPasswordSchema = z.object({ email: emailField })

export const resetPasswordSchema = z
  .object({
    newPassword: passwordField,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordField,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type ProfileValues = z.infer<typeof profileSchema>
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>
export type SettingsState = { error?: string; message?: string }
