"use client"

import { useEffect, useActionState } from "react"
import Link from "next/link"

import { resetPasswordAction } from "@/lib/actions/auth"
import { createClient } from "@/lib/supabase/client"
import { INITIAL_AUTH_STATE } from "@/lib/validators/auth"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** New-password form shown after the user follows a recovery link. */
export function ResetPasswordForm() {
  const [state, action, isPending] = useActionState(
    resetPasswordAction,
    INITIAL_AUTH_STATE
  )

  // The browser client exchanges the recovery link's `code` for a session on
  // init (detectSessionInUrl); getSession() is what triggers that on this page.
  useEffect(() => {
    void createClient().auth.getSession()
  }, [])

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-ink-900">Choose a new password</h1>
        <p className="text-body text-ink-500">
          At least 8 characters, with one letter and one number.
        </p>
      </div>

      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      {state.message ? (
        <p role="status" className="text-body text-success-600">
          {state.message}
        </p>
      ) : null}

      {!state.message ? (
        <form action={action} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword">New password</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              className="h-11"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              className="h-11"
              required
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Updating…" : "Update password"}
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
          Sign in
        </Button>
      )}
    </div>
  )
}
