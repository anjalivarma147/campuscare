"use client"

import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { FieldError } from "@/components/layout/field-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginSchema, type LoginValues } from "@/lib/validators/auth"

/**
 * Design.md §26.1 — login: email + password, one primary action, no role
 * selector (both roles use this page). Client Zod validation is live here;
 * task 2.12 replaces the disabled submit with the login Server Action.
 */
export function LoginForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  })

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Welcome back</h1>
        <p className="text-body text-ink-500">
          Sign in to follow your complaints.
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
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="h-11"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          <FieldError id="password-error">{errors.password?.message}</FieldError>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled>
          Sign in
        </Button>

        <p className="text-meta text-ink-500">Admins use this same page.</p>
      </form>

      <div className="flex items-center gap-3 text-meta text-ink-500">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        New here?
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>

      <Button variant="outline" size="lg" className="w-full" render={<Link href="/register" />}>
        Create an account
      </Button>
    </div>
  )
}
