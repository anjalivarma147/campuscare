"use client"

import { startTransition, useActionState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { loginAction } from "@/lib/actions/auth"
import {
  INITIAL_AUTH_STATE,
  loginSchema,
  type LoginValues,
} from "@/lib/validators/auth"
import { ErrorBanner } from "@/components/layout/error-state"
import { FieldError } from "@/components/layout/field-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * Design.md Â§26.1 â€” login: email + password, one primary action, no role
 * selector (both roles use this page). Client Zod validation runs on blur;
 * the Server Action re-parses the same schema and performs the real login.
 */
export function LoginForm() {
  const [state, action, isPending] = useActionState(
    loginAction,
    INITIAL_AUTH_STATE
  )
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  })

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData()
    formData.set("email", values.email)
    formData.set("password", values.password)
    startTransition(() => action(formData))
  })

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Welcome back</h1>
        <p className="text-body text-ink-500">
          Sign in to follow your complaints.
        </p>
      </div>

      <form noValidate className="flex flex-col gap-5" onSubmit={onSubmit}>
        {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
        {state.message ? (
          <p className="text-body text-ink-500">{state.message}</p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-11"
            aria-invalid={errors.email || state.fieldErrors?.email ? true : undefined}
            aria-describedby={
              errors.email || state.fieldErrors?.email ? "email-error" : undefined
            }
            {...register("email")}
          />
          <FieldError id="email-error">
            {errors.email?.message ?? state.fieldErrors?.email}
          </FieldError>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="h-11"
            aria-invalid={
              errors.password || state.fieldErrors?.password ? true : undefined
            }
            aria-describedby={
              errors.password || state.fieldErrors?.password
                ? "password-error"
                : undefined
            }
            {...register("password")}
          />
          <FieldError id="password-error">
            {errors.password?.message ?? state.fieldErrors?.password}
          </FieldError>
          <Link
            href="/forgot-password"
            className="self-end text-meta text-brand-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isPending}
          aria-busy={isPending}
        >
          {isPending ? "Signing inâ€¦" : "Sign in"}
        </Button>

        <p className="text-meta text-ink-500">Admins use this same page.</p>
      </form>

      <div className="flex items-center gap-3 text-meta text-ink-500">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        New here?
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>

      <Button
        variant="outline"
        size="lg"
        className="w-full"
        nativeButton={false} render={<Link href="/register" />}
      >
        Create an account
      </Button>
    </div>
  )
}
