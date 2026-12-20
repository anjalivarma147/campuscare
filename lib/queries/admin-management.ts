import "server-only"

import { COMPLAINTS_PAGE_SIZE, type ComplaintStatus } from "@/lib/constants"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"]
type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type CategoryRow = Database["public"]["Tables"]["categories"]["Row"]

type StudentProfileRow = Pick<
  ProfileRow,
  "id" | "full_name" | "roll_no" | "department" | "is_active" | "created_at"
>
type StudentComplaintRow = Pick<
  ComplaintRow,
  "id" | "student_id" | "complaint_no" | "title" | "status" | "priority" | "created_at"
>

const UUID = /^[0-9a-f-]{36}$/i
const OPEN_STATUSES: ComplaintStatus[] = ["Submitted", "Under Review", "In Progress", "Reopened"]
const PROFILE_PANEL_LIMIT = 20

export type StudentComplaint = Pick<
  ComplaintRow,
  "id" | "complaint_no" | "title" | "status" | "priority" | "created_at"
>

export type AdminStudentRow = {
  id: string
  fullName: string
  /**
   * Email lives in auth.users, which the cookie-session (RLS) client cannot
   * read. It is null until the schema exposes it to authenticated admins; the
   * table renders a neutral placeholder rather than invented data.
   */
  email: string | null
  rollNo: string | null
  department: string | null
  isActive: boolean
  joinedAt: string
  complaintCount: number
  openCount: number
  /** Most recent complaints, for the read-only profile panel. */
  complaints: StudentComplaint[]
}

export type StudentActiveFilter = "all" | "active" | "inactive"

export type StudentFilters = {
  q?: string
  active?: StudentActiveFilter
  page?: number
}

/**
 * PRD FR-13 / §18 — student accounts with complaint counts and joined date.
 * The cookie-session client is used throughout: the admin SELECT policy on
 * profiles/complaints is the only source of cross-student visibility.
 */
export async function getAdminStudentsPage({
  filters,
}: {
  filters: StudentFilters
}): Promise<{
  rows: AdminStudentRow[]
  total: number
  page: number
  pageSize: number
}> {
  const supabase = await createClient()
  const requestedPage = filters.page ?? 1
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? Math.floor(requestedPage) : 1
  const term = (filters.q ?? "").trim().slice(0, 120).replace(/[,()%\\]/g, " ")
  const active = filters.active ?? "all"

  let query = supabase
    .from("profiles")
    .select("id, full_name, roll_no, department, is_active, created_at", { count: "exact" })
    .eq("role", "student")

  if (active === "active") query = query.eq("is_active", true)
  else if (active === "inactive") query = query.eq("is_active", false)
  if (term) query = query.or(`full_name.ilike.%${term}%,roll_no.ilike.%${term}%`)

  const from = (page - 1) * COMPLAINTS_PAGE_SIZE
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + COMPLAINTS_PAGE_SIZE - 1)
  if (error) throw new Error("Could not load students")

  const profiles = (data ?? []) as StudentProfileRow[]
  const ids = profiles.map((row) => row.id)

  let complaints: StudentComplaintRow[] = []
  if (ids.length > 0) {
    const { data: found, error: complaintsError } = await supabase
      .from("complaints")
      .select("id, student_id, complaint_no, title, status, priority, created_at")
      .in("student_id", ids)
      .order("created_at", { ascending: false })
    if (complaintsError) throw new Error("Could not load student complaints")
    complaints = (found ?? []) as StudentComplaintRow[]
  }

  const grouped = new Map<string, { all: StudentComplaintRow[]; open: number }>()
  for (const complaint of complaints) {
    const group = grouped.get(complaint.student_id) ?? { all: [], open: 0 }
    group.all.push(complaint)
    if (OPEN_STATUSES.includes(complaint.status)) group.open += 1
    grouped.set(complaint.student_id, group)
  }

  const rows: AdminStudentRow[] = profiles
    .filter((profile) => UUID.test(profile.id))
    .map((profile) => {
      const group = grouped.get(profile.id)
      const all = group?.all ?? []
      return {
        id: profile.id,
        fullName: profile.full_name,
        email: null,
        rollNo: profile.roll_no,
        department: profile.department,
        isActive: profile.is_active,
        joinedAt: profile.created_at,
        complaintCount: all.length,
        openCount: group?.open ?? 0,
        complaints: all.slice(0, PROFILE_PANEL_LIMIT).map((complaint) => ({
          id: complaint.id,
          complaint_no: complaint.complaint_no,
          title: complaint.title,
          status: complaint.status,
          priority: complaint.priority,
          created_at: complaint.created_at,
        })),
      }
    })

  return { rows, total: count ?? 0, page, pageSize: COMPLAINTS_PAGE_SIZE }
}

export type AdminCategoryRow = CategoryRow & { complaintCount: number }

/** PRD FR-14 — every category (active or not) with its historical complaint count. */
export async function getAdminCategories(): Promise<AdminCategoryRow[]> {
  const supabase = await createClient()
  const [{ data, error }, { data: complaintRows, error: countError }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, description, is_active, created_at")
      .order("name", { ascending: true }),
    supabase.from("complaints").select("category_id"),
  ])
  if (error) throw new Error("Could not load categories")
  if (countError) throw new Error("Could not load complaint counts")

  const counts = new Map<string, number>()
  for (const row of complaintRows ?? []) {
    counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1)
  }

  return (data ?? []).map((row) => ({
    ...row,
    complaintCount: counts.get(row.id) ?? 0,
  })) as AdminCategoryRow[]
}
