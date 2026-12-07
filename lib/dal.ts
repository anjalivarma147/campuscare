import "server-only"

import { redirect } from "next/navigation"

import type { UserRole } from "@/lib/constants"
import { createClient } from "@/lib/supabase/server"

/**
 * Data Access Layer (Architecture.md §19). Every protected page and action
 * goes through here: the role comes from `profiles` in the database, never
 * from a client claim or a cookie. `auth.getUser()` verifies the session with
 * Supabase on every call.
 */
export type AppUser = {
  id: string
  email: string
  fullName: string
  department: string | null
  rollNo: string | null
  avatarPath: string | null
  role: UserRole
  isActive: boolean
}

/** Returns the verified user, or null for anonymous / deactivated accounts. */
export async function getUser(): Promise<AppUser | null> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return null

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, department, roll_no, avatar_path, role, is_active")
    .eq("id", user.id)
    .maybeSingle()

  // No profile (trigger failed) or deactivated student => treated as signed out.
  if (!profile || !profile.is_active) return null

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    department: profile.department,
    rollNo: profile.roll_no,
    avatarPath: profile.avatar_path,
    role: profile.role,
    isActive: profile.is_active,
  }
}

/**
 * Short-lived signed URL for the private avatar object (15 min). The bucket
 * is private, so the path alone must never be rendered as a public URL.
 */
export async function getAvatarUrl(path: string | null): Promise<string | null> {
  if (!path) return null
  const supabase = await createClient()
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 900)
  return data?.signedUrl ?? null
}

/** Anonymous visitors go to /login, including deactivated accounts. */
export async function requireUser(): Promise<AppUser> {
  const user = await getUser()
  if (!user) redirect("/login")
  return user
}

/** Students who visit /admin are sent back to their own dashboard. */
export async function requireAdmin(): Promise<AppUser> {
  const user = await requireUser()
  if (user.role !== "admin") redirect("/dashboard")
  return user
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message)
    this.name = "ForbiddenError"
  }
}

/**
 * For Server Actions: throws instead of redirecting so the caller can return
 * a friendly error toast while the UI state stays where the user left it.
 */
export async function assertAdmin(): Promise<AppUser> {
  const user = await getUser()
  if (!user) throw new ForbiddenError("Not authenticated")
  if (user.role !== "admin") throw new ForbiddenError("Forbidden")
  return user
}
