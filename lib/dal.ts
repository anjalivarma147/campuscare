import "server-only"

import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"

/**
 * Data Access Layer (Architecture.md §19). Every protected page and action
 * goes through here. `auth.getUser()` verifies the session with Supabase on
 * every call.
 */
export type AppUser = {
  id: string
  email: string
  fullName: string
  /** Authoritative role read from profiles — never from JWT metadata or the client. */
  role: "student" | "admin"
  department: string | null
  rollNo: string | null
  avatarPath: string | null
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
    .select("role, full_name, department, roll_no, avatar_path, is_active")
    .eq("id", user.id)
    .maybeSingle()

  // No profile (trigger failed) or deactivated student => treated as signed out.
  if (!profile || !profile.is_active) return null

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
    department: profile.department,
    rollNo: profile.roll_no,
    avatarPath: profile.avatar_path,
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

/**
 * Admin pages and actions call this first. The role comes from the verified
 * profile row (not the client); a student is sent back to their dashboard.
 * RLS remains the final authority on the data itself.
 */
export async function requireAdmin(): Promise<AppUser> {
  const user = await getUser()
  if (!user) redirect("/login")
  if (user.role !== "admin") redirect("/dashboard")
  return user
}
