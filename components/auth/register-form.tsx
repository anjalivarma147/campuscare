"use client"

import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { FieldError } from "@/components/layout/field-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { registerSchema, type RegisterValues } from "@/lib/validators/auth"

const PASSWORD_RULES = "At least 8 characters, with one letter and one number."

/**
 * Design.md §26.1 — register: full name, email, optional roll number,
 * password + confirm. The role is never a field: the database trigger always
 * creates `student` (PRD §20). Task 2.12 wires the Server Action.
 */
export function RegisterForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
  })

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Create your account</h1>
        <p className="text-body text-ink-500">
          One account for every complaint you file.
        </p>
      </div>

      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={handleSubmit(() => {
          /* wired in 2.12 */
        })}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            className="h-11"
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={errors.fullName ? "fullName-error" : undefined}
            {...register("fullName")}
          />
          <FieldError id="fullName-error">{errors.fullName?.message}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-11"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
          <FieldError id="email-error">{errors.email?.message}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rollNo">Roll number (optional)</Label>
          <Input
            id="rollNo"
            type="text"
            autoComplete="off"
            className="h-11"
            aria-invalid={errors.rollNo ? true : undefined}
            aria-describedby={errors.rollNo ? "rollNo-error" : undefined}
            {...register("rollNo")}
          />
          <FieldError id="rollNo-error">{errors.rollNo?.message}</FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-11"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : "password-help"}
            {...register("password")}
          />
          <FieldError id="password-error">{errors.password?.message}</FieldError>
          {errors.password ? null : (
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
            aria-invalid={errors.confirmPassword ? true : undefined}
            aria-describedby={
              errors.confirmPassword ? "confirmPassword-error" : undefined
            }
            {...register("confirmPassword")}
          />
          <FieldError id="confirmPassword-error">
            {errors.confirmPassword?.message}
          </FieldError>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled>
          Create account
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
