"use client"

import { useActionState } from "react"
import Link from "next/link"

import { requestPasswordResetAction } from "@/lib/actions/auth"
import { INITIAL_AUTH_STATE } from "@/lib/validators/auth"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Requests a Supabase Auth recovery link for the entered email. */
export function ForgotPasswordForm() {
  const [state, action, isPending] = useActionState(
    requestPasswordResetAction,
    INITIAL_AUTH_STATE
  )

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Reset your password</h1>
        <p className="text-body text-ink-500">
          Enter your email and we&apos;ll send you a link to choose a new password.
        </p>
      </div>

      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      {state.message ? (
        <p role="status" className="text-body text-success-600">
          {state.message}
        </p>
      ) : null}
      {state.devDiagnostic ? (
        <p role="status" className="text-meta text-ink-500">
          {state.devDiagnostic}
        </p>
      ) : null}
      {!state.message ? (
        <form action={action} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              className="h-11"
              required
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      ) : (
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          nativeButton={false}
          render={<Link href="/login" />}
        >
          Back to sign in
        </Button>
      )}

      <p className="text-center text-meta text-ink-500">
        Remembered it? <Link href="/login" className="text-brand-700 hover:underline">Sign in</Link>
      </p>
    </div>
  )
}
