import "server-only"

import type { ComplaintStatus } from "@/lib/constants"
import { buildSearchFilter, normalizeFilters, type ComplaintFilters } from "@/lib/queries/complaints"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"]

export type AdminStats = {
  open: number
  resolved30d: number
  avgResolutionDays: number | null
  reopenRate: number
}

/** COUNT/SUM in SQL — never fetch rows to the client just to count them. */
export async function getAdminStats(): Promise<AdminStats> {
  const supabase = await createClient()
  const [{ data: openRows }, { data: recent }, { data: allRows }] =
    await Promise.all([
      supabase
        .from("complaints")
        .select("id", { count: "exact", head: true })
        .in("status", ["Submitted", "Under Review", "In Progress", "Reopened"]),
      supabase
        .from("complaints")
        .select("resolved_at, created_at")
        .eq("status", "Resolved")
        .gte("resolved_at", new Date(Date.now() - 30 * 86_400_000).toISOString()),
      supabase.from("complaints").select("status, resolved_at, created_at"),
    ])

  const resolved = recent ?? []
  const resolutionDays = resolved
    .map((row) =>
      row.resolved_at
        ? (new Date(row.resolved_at).getTime() - new Date(row.created_at).getTime()) /
          86_400_000
        : null
    )
    .filter((value): value is number => value !== null)

  const all = allRows ?? []
  const reopened = all.filter((row) => row.status === "Reopened").length

  return {
    open: openRows === null ? 0 : (openRows as unknown as number),
    resolved30d: resolved.length,
    avgResolutionDays:
      resolutionDays.length > 0
        ? Math.round((resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length) * 10) / 10
        : null,
    reopenRate: all.length > 0 ? Math.round((reopened / all.length) * 100) : 0,
  }
}

export async function getNeedsAttention(limit = 5) {
  const supabase = await createClient()
  const { data } = await supabase
    .from("complaints")
    .select("id, complaint_no, title, status, priority, created_at")
    .in("status", ["Submitted", "Under Review", "In Progress", "Reopened"])
    .order("created_at", { ascending: true })
    .limit(limit)
  return data ?? []
}

/** Admin RLS sees every profile, so the user-session client is enough here. */
export async function getStudentNames(): Promise<Record<string, string>> {
  const supabase = await createClient()
  const { data } = await supabase.from("profiles").select("id, full_name")
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.full_name]))
}

export async function getStudents() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, roll_no, role, is_active, created_at")
    .eq("role", "student")
    .order("created_at", { ascending: false })
  if (error) throw new Error("Could not load students")
  return (data ?? []) as ProfileRow[]
}

export async function getStudentComplaintCount(id: string) {
  const supabase = await createClient()
  const { count } = await supabase
    .from("complaints")
    .select("id", { count: "exact", head: true })
    .eq("student_id", id)
  return count ?? 0
}

export async function getAllCategories() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("categories")
    .select("id, name, description, is_active")
    .order("name")
  return data ?? []
}

export function matchesStatus(status: string): status is ComplaintStatus {
  return ["Submitted", "Under Review", "In Progress", "Resolved", "Rejected", "Reopened"].includes(status)
}

/**
 * Admin search by student name: profile names are not in the complaints table,
 * so resolve matches via RLS-visible profiles; complaint rows stay RLS-scoped.
 */
export async function findStudentIdsByName(term: string): Promise<string[]> {
  const clean = term.replace(/[,()%\\]/g, " ").trim()
  if (clean.length < 2) return []
  const supabase = await createClient()
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "student")
    .ilike("full_name", `%${clean}%`)
    .limit(200)
  return (data ?? []).map((row) => row.id)
}

export async function getStudentOptions(): Promise<Array<{ id: string; full_name: string }>> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "student")
    .order("full_name")
  return data ?? []
}

/** PRD §19 — one row per filtered complaint, with the exact CSV columns. */
export type ExportRow = {
  complaint_no: string
  created_at: string
  student: string
  category: string
  priority: string
  status: string
  resolved_at: string
  days_to_resolve: string
}

export async function getExportRows(filters: ComplaintFilters): Promise<ExportRow[]> {
  const supabase = await createClient()
  const normalized = normalizeFilters(filters)

  let query = supabase
    .from("complaints")
    .select("complaint_no, created_at, student_id, category_id, priority, status, resolved_at")
    .order("created_at", { ascending: false })
    .limit(5000)

  if (normalized.studentId) query = query.eq("student_id", normalized.studentId)
  if (normalized.status) query = query.eq("status", normalized.status)
  if (normalized.priority) query = query.eq("priority", normalized.priority)
  if (normalized.categoryId) query = query.eq("category_id", normalized.categoryId)
  if (normalized.dateFrom) query = query.gte("created_at", `${normalized.dateFrom}T00:00:00Z`)
  if (normalized.dateTo) query = query.lte("created_at", `${normalized.dateTo}T23:59:59Z`)
  const search = buildSearchFilter(normalized)
  if (search) query = query.or(search)

  const { data, error } = await query
  if (error) throw new Error("Could not build the report")

  const [names, categories] = await Promise.all([getStudentNames(), getAllCategories()])
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]))

  return (data ?? []).map((row) => ({
    complaint_no: row.complaint_no,
    created_at: row.created_at,
    student: names[row.student_id] ?? "",
    category: categoryNames.get(row.category_id) ?? "",
    priority: row.priority,
    status: row.status,
    resolved_at: row.resolved_at ?? "",
    days_to_resolve: row.resolved_at
      ? String(
          Math.round(
            ((new Date(row.resolved_at).getTime() - new Date(row.created_at).getTime()) /
              86_400_000) *
              10
          ) / 10
        )
      : "",
  }))
}
