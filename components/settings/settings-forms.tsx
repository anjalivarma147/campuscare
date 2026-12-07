"use client"

import { useActionState, useEffect, useRef } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"

import { changePasswordAction, updateProfileAction } from "@/lib/actions/settings"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Design.md §10 — two short forms, 560 px column, no role or password display. */
export function SettingsForms({
  fullName,
  email,
  department,
  rollNo,
  avatarUrl,
}: {
  fullName: string
  email: string
  department: string | null
  rollNo: string | null
  avatarUrl: string | null
}) {
  const router = useRouter()
  const [profileState, profileAction, profilePending] = useActionState(updateProfileAction, {})
  const [passwordState, passwordAction, passwordPending] = useActionState(changePasswordAction, {})
  const shown = useRef(new Set<string>())

  useEffect(() => {
    for (const [key, message] of [
      ["profile", profileState.message],
      ["password", passwordState.message],
    ] as const) {
      if (message && !shown.current.has(key)) {
        shown.current.add(key)
        void import("sonner").then(({ toast }) => toast.success(message))
        router.refresh()
      }
    }
  }, [profileState.message, passwordState.message, router])

  return (
    <div className="flex max-w-[560px] flex-col gap-6">
      <section className="rounded-md border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-h3 text-ink-900">Profile</h2>
        <p className="mt-1 text-body text-ink-500">
          Signed in as {email}. Roles are managed by administrators only.
        </p>
        <form action={profileAction} className="mt-4 flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-label font-medium text-ink-700">Profile photo</legend>
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt={`${fullName}'s profile photo`}
                  width={64}
                  height={64}
                  unoptimized
                  className="size-16 rounded-full object-cover ring-1 ring-line"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-16 items-center justify-center rounded-full bg-brand-100 text-h3 font-medium text-brand-700"
                >
                  {fullName
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
              )}
              <div className="flex flex-col gap-1">
                <Label htmlFor="avatar">Photo (optional)</Label>
                <Input
                  id="avatar"
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="h-auto py-1.5"
                />
                <span className="text-meta text-ink-500">JPG, PNG or WebP · up to 2 MB</span>
              </div>
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" name="fullName" defaultValue={fullName} minLength={2} maxLength={80} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="department">Department (optional)</Label>
            <Input
              id="department"
              name="department"
              defaultValue={department ?? ""}
              maxLength={80}
              placeholder="e.g. Computer Science"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rollNo">Enrollment / roll number</Label>
            <Input
              id="rollNo"
              name="rollNo"
              defaultValue={rollNo ?? ""}
              minLength={3}
              maxLength={20}
              placeholder="e.g. 21BCS1042"
            />
            <span className="text-meta text-ink-500">
              3–20 characters, unique across students. Leave blank if you don&apos;t have one.
            </span>
          </div>
          {profileState.error ? <ErrorBanner>{profileState.error}</ErrorBanner> : null}
          {profileState.message ? (
            <p role="status" className="text-meta text-success-600">{profileState.message}</p>
          ) : null}
          <Button type="submit" disabled={profilePending} className="self-start">
            {profilePending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </section>

      <section className="rounded-md border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-h3 text-ink-900">Change password</h2>
        <p className="mt-1 text-body text-ink-500">
          At least 8 characters, with one letter and one number.
        </p>
        <form action={passwordAction} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="currentPassword">Current password</Label>
            <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword">New password</Label>
            <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
          </div>
          {passwordState.error ? <ErrorBanner>{passwordState.error}</ErrorBanner> : null}
          {passwordState.message ? (
            <p role="status" className="text-meta text-success-600">{passwordState.message}</p>
          ) : null}
          <Button type="submit" disabled={passwordPending} className="self-start">
            {passwordPending ? "Changing…" : "Change password"}
          </Button>
        </form>
      </section>
    </div>
  )
}
