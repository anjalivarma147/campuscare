import "server-only"

import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  COMPLAINTS_PAGE_SIZE,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/lib/constants"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type ResponseRow = Database["public"]["Tables"]["responses"]["Row"]
type HistoryRow = Database["public"]["Tables"]["complaint_history"]["Row"]
type FeedbackRow = Database["public"]["Tables"]["feedback"]["Row"]

const UUID = /^[0-9a-f-]{36}$/i

export type ComplaintFilters = {
  search?: string
  status?: string
  categoryId?: string
  priority?: string
  page?: number
}

/** Only allow values the app knows about; never pass raw query strings to SQL. */
export function normalizeFilters(filters: ComplaintFilters) {
  const status = COMPLAINT_STATUSES.find((s) => s === filters.status)
  const priority = COMPLAINT_PRIORITIES.find((p) => p === filters.priority)
  const page = Math.max(1, Number(filters.page) || 1)
  const search = filters.search?.trim().slice(0, 120) || undefined
  return {
    status: status as ComplaintStatus | undefined,
    priority: priority as ComplaintPriority | undefined,
    categoryId: filters.categoryId && UUID.test(filters.categoryId) ? filters.categoryId : undefined,
    page,
    search,
  }
}

/** PostgREST `.or()` needs a single escaped string; shared by list and export. */
export function buildSearchFilter(normalized: ReturnType<typeof normalizeFilters>) {
  const term = normalized.search?.replace(/[,()%\\]/g, " ").trim()
  if (!term) return undefined
  return `title.ilike.%${term}%,complaint_no.ilike.%${term}%`
}


export async function getActiveCategories() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("categories")
    .select("id, name")
    .eq("is_active", true)
    .order("name")

  if (error) throw new Error("Could not load categories")
  return data
}

export async function getComplaintsPage({
  studentId,
  filters,
}: {
  studentId: string
  filters: ComplaintFilters
}) {
  const supabase = await createClient()
  const normalized = normalizeFilters(filters)

  let query = supabase.from("complaints").select("*", { count: "exact" })

  query = query.eq("student_id", studentId)
  if (normalized.status) query = query.eq("status", normalized.status)
  if (normalized.priority) query = query.eq("priority", normalized.priority)
  if (normalized.categoryId) query = query.eq("category_id", normalized.categoryId)
  const search = buildSearchFilter(normalized)
  if (search) query = query.or(search)

  const from = (normalized.page - 1) * COMPLAINTS_PAGE_SIZE
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + COMPLAINTS_PAGE_SIZE - 1)

  if (error) throw new Error("Could not load complaints")
  return {
    rows: data as ComplaintRow[],
    total: count ?? 0,
    page: normalized.page,
    pageSize: COMPLAINTS_PAGE_SIZE,
  }
}

export type ComplaintDetail = {
  complaint: ComplaintRow
  responses: Array<ResponseRow & { authorName: string }>
  history: Array<HistoryRow & { actorName: string }>
  feedback: FeedbackRow | null
}

/**
 * RLS restricts the complaint, responses, history and feedback to the owner,
 * so an unknown UUID and someone else's UUID both return null. Historical
 * staff entries use a generic label because the student session cannot read
 * another profile.
 */
export async function getComplaintDetail(
  id: string
): Promise<ComplaintDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const supabase = await createClient()

  const { data: complaint } = await supabase
    .from("complaints")
    .select("*")
    .eq("id", id)
    .maybeSingle()
  if (!complaint) return null

  const [{ data: responses }, { data: history }, { data: feedback }] =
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
    ])

  return {
    complaint,
    responses: (responses ?? []).map((row) => ({
      ...row,
      authorName: "CampusCare",
    })),
    history: (history ?? []).map((row) => ({
      ...row,
      actorName: row.changed_by === complaint.student_id ? "You" : "CampusCare",
    })),
    feedback,
  }
}
