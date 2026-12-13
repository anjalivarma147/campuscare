import "server-only"

import {
  COMPLAINTS_PAGE_SIZE,
  nextAdminStatuses,
  type ComplaintStatus,
} from "@/lib/constants"
import { normalizeFilters, type ComplaintFilters } from "@/lib/queries/complaints"
import { createClient } from "@/lib/supabase/server"
import type { AttachmentMeta } from "@/lib/validators/complaint"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type ResponseRow = Database["public"]["Tables"]["responses"]["Row"]
type HistoryRow = Database["public"]["Tables"]["complaint_history"]["Row"]
type FeedbackRow = Database["public"]["Tables"]["feedback"]["Row"]

const UUID = /^[0-9a-f-]{36}$/i
const OPEN_STATUSES: ComplaintStatus[] = ["Submitted", "Under Review", "In Progress", "Reopened"]

/** Name lookup for a set of profile ids; RLS lets an admin read every row. */
async function profileNames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[]
): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].filter((id) => UUID.test(id))
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", unique)
  if (error) throw new Error("Could not load profiles")
  return new Map((data ?? []).map((row) => [row.id, row.full_name]))
}

async function categoryNames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[]
): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].filter((id) => UUID.test(id))
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase
    .from("categories")
    .select("id, name")
    .in("id", unique)
  if (error) throw new Error("Could not load categories")
  return new Map((data ?? []).map((row) => [row.id, row.name]))
}

export type AdminDashboard = {
  total: number
  open: number
  resolved: number
  rejected: number
  awaitingFeedback: number
  recent: Array<
    Pick<ComplaintRow, "id" | "complaint_no" | "title" | "status" | "priority" | "created_at" | "student_id"> & {
      studentName: string
    }
  >
}

/**
 * Admin overview. Every query uses the cookie-session client: the admin RLS
 * policies restored in 00014_admin_access.sql are the only thing that grants
 * cross-student visibility. requireAdmin() must have run before this call.
 */
export async function getAdminDashboard(): Promise<AdminDashboard> {
  const supabase = await createClient()
  const [
    { count: total, error: totalError },
    { count: open, error: openError },
    { count: resolved, error: resolvedError },
    { count: rejected, error: rejectedError },
    { data: terminal, error: terminalError },
    { data: recent, error: recentError },
  ] = await Promise.all([
    supabase.from("complaints").select("id", { count: "exact", head: true }),
    supabase.from("complaints").select("id", { count: "exact", head: true }).in("status", OPEN_STATUSES),
    supabase.from("complaints").select("id", { count: "exact", head: true }).eq("status", "Resolved"),
    supabase.from("complaints").select("id", { count: "exact", head: true }).eq("status", "Rejected"),
    supabase.from("complaints").select("id").in("status", ["Resolved", "Rejected"]),
    supabase
      .from("complaints")
      .select("id, complaint_no, title, status, priority, created_at, student_id")
      .order("created_at", { ascending: false })
      .limit(8),
  ])

  if (totalError || openError || resolvedError || rejectedError || terminalError || recentError) {
    throw new Error("Could not load admin dashboard")
  }

  const terminalIds = (terminal ?? []).map((row) => row.id)
  let ratedIds = new Set<string>()
  if (terminalIds.length > 0) {
    const { data: rated, error: ratedError } = await supabase
      .from("feedback")
      .select("complaint_id")
      .in("complaint_id", terminalIds)
    if (ratedError) throw new Error("Could not load feedback")
    ratedIds = new Set((rated ?? []).map((row) => row.complaint_id))
  }

  const names = await profileNames(
    supabase,
    (recent ?? []).map((row) => row.student_id)
  )

  return {
    total: total ?? 0,
    open: open ?? 0,
    resolved: resolved ?? 0,
    rejected: rejected ?? 0,
    awaitingFeedback: terminalIds.filter((id) => !ratedIds.has(id)).length,
    recent: (recent ?? []).map((row) => ({
      ...row,
      studentName: names.get(row.student_id) ?? "Student",
    })),
  }
}

export type AdminComplaintRow = ComplaintRow & {
  studentName: string
  categoryName: string
}

export type AdminComplaintsFilters = ComplaintFilters & { student?: string }

/** Admin list: all complaints, paginated, with the same filter vocabulary as the student list. */
export async function getAdminComplaintsPage({
  filters,
}: {
  filters: AdminComplaintsFilters
}) {
  const supabase = await createClient()
  const normalized = normalizeFilters(filters)
  const studentTerm = filters.student?.trim().slice(0, 120)
  let studentIds: string[] | undefined
  if (studentTerm) {
    const { data: matches, error: matchError } = await supabase
      .from("profiles")
      .select("id")
      .ilike("full_name", `%${studentTerm.replace(/[,()%\\]/g, " ")}%`)
      .limit(200)
    if (matchError) throw new Error("Could not search students")
    studentIds = (matches ?? []).map((row) => row.id)
  }

  const noMatch = studentIds !== undefined && studentIds.length === 0
  let query = supabase.from("complaints").select("*", { count: "exact" })
  if (noMatch) {
    query = query.eq("id", "00000000-0000-0000-0000-000000000000")
  } else {
    if (studentIds) query = query.in("student_id", studentIds)
    if (normalized.status) query = query.eq("status", normalized.status)
    if (normalized.priority) query = query.eq("priority", normalized.priority)
    if (normalized.categoryId) query = query.eq("category_id", normalized.categoryId)
    const search = buildAdminSearch(normalized.search)
    if (search) query = query.or(search)
  }

  const from = (normalized.page - 1) * COMPLAINTS_PAGE_SIZE
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + COMPLAINTS_PAGE_SIZE - 1)

  if (error) throw new Error("Could not load complaints")
  const rows = (data ?? []) as ComplaintRow[]
  const [students, categories] = await Promise.all([
    profileNames(supabase, rows.map((row) => row.student_id)),
    categoryNames(supabase, rows.map((row) => row.category_id)),
  ])

  return {
    rows: rows.map((row) => ({
      ...row,
      studentName: students.get(row.student_id) ?? "Student",
      categoryName: categories.get(row.category_id) ?? "Category",
    })) as AdminComplaintRow[],
    total: count ?? 0,
    page: normalized.page,
    pageSize: COMPLAINTS_PAGE_SIZE,
  }
}

function buildAdminSearch(search: string | undefined) {
  const term = search?.replace(/[,()%\\]/g, " ").trim()
  if (!term) return undefined
  return `title.ilike.%${term}%,complaint_no.ilike.%${term}%`
}

export type AdminComplaintDetail = {
  complaint: ComplaintRow
  studentName: string
  studentRollNo: string | null
  categoryName: string
  responses: Array<ResponseRow & { authorName: string }>
  history: Array<HistoryRow & { actorName: string }>
  feedback: FeedbackRow | null
  attachments: Array<AttachmentMeta & { url: string | null }>
  /** Statuses still available to this admin under PRD §13 (UI hint only). */
  allowedNext: readonly ComplaintStatus[]
}

/** Full case file for an administrator, including the student's feedback. */
export async function getAdminComplaintDetail(
  id: string
): Promise<AdminComplaintDetail | null> {
  if (!UUID.test(id)) return null
  const supabase = await createClient()

  const { data: complaint } = await supabase
    .from("complaints")
    .select("*")
    .eq("id", id)
    .maybeSingle()
  if (!complaint) return null

  const [{ data: responses }, { data: history }, { data: feedback }, { data: student }, { data: category }] =
    await Promise.all([
      supabase
        .from("responses")
        .select("*")
        .eq("complaint_id", id)
        .order("created_at", { ascending: true }),
      supabase
        .from("complaint_history")
        .select("*")
        .eq("complaint_id", id)
        .order("created_at", { ascending: true }),
      supabase.from("feedback").select("*").eq("complaint_id", id).maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name, roll_no")
        .eq("id", complaint.student_id)
        .maybeSingle(),
      supabase.from("categories").select("name").eq("id", complaint.category_id).maybeSingle(),
    ])

  const actorIds = (history ?? []).map((row) => row.changed_by)
  const authorIds = (responses ?? []).map((row) => row.author_id)
  const people = await profileNames(supabase, [...actorIds, ...authorIds])

  const files = complaint.attachments as unknown as AttachmentMeta[]
  const attachments = await Promise.all(
    files.map(async (file) => {
      const { data } = await supabase.storage.from("attachments").createSignedUrl(file.path, 900)
      return { ...file, url: data?.signedUrl ?? null }
    })
  )

  return {
    complaint,
    studentName: student?.full_name ?? "Student",
    studentRollNo: student?.roll_no ?? null,
    categoryName: category?.name ?? "Category",
    responses: (responses ?? []).map((row) => ({
      ...row,
      authorName: people.get(row.author_id) ?? "CampusCare",
    })),
    history: (history ?? []).map((row) => ({
      ...row,
      actorName:
        row.changed_by === complaint.student_id
          ? (student?.full_name ?? "Student")
          : (people.get(row.changed_by) ?? "CampusCare"),
    })),
    feedback: (feedback ?? null) as FeedbackRow | null,
    attachments,
    allowedNext: nextAdminStatuses(complaint.status),
  }
}
