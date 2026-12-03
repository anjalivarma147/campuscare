import "server-only"

import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  COMPLAINTS_PAGE_SIZE,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/lib/constants"
import { createClient } from "@/lib/supabase/server"
import { createServiceClient } from "@/lib/supabase/service"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type ResponseRow = Database["public"]["Tables"]["responses"]["Row"]
type HistoryRow = Database["public"]["Tables"]["complaint_history"]["Row"]
type FeedbackRow = Database["public"]["Tables"]["feedback"]["Row"]

const UUID = /^[0-9a-f-]{36}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export type ComplaintFilters = {
  search?: string
  status?: string
  categoryId?: string
  priority?: string
  studentId?: string
  studentIds?: string[]
  dateFrom?: string
  dateTo?: string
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
    studentId: filters.studentId && UUID.test(filters.studentId) ? filters.studentId : undefined,
    studentIds: (filters.studentIds ?? []).filter((id) => UUID.test(id)).slice(0, 200),
    dateFrom: filters.dateFrom && DATE.test(filters.dateFrom) ? filters.dateFrom : undefined,
    dateTo: filters.dateTo && DATE.test(filters.dateTo) ? filters.dateTo : undefined,
    page,
    search,
  }
}

/** PostgREST `.or()` needs a single escaped string; shared by list and export. */
export function buildSearchFilter(normalized: ReturnType<typeof normalizeFilters>) {
  const term = normalized.search?.replace(/[,()%\\]/g, " ").trim()
  if (!term) return undefined
  const parts = [`title.ilike.%${term}%`, `complaint_no.ilike.%${term}%`]
  if (normalized.studentIds.length > 0) {
    parts.push(`student_id.in.(${normalized.studentIds.join(",")})`)
  }
  return parts.join(",")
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
  studentId?: string
  filters: ComplaintFilters
}) {
  const supabase = await createClient()
  const normalized = normalizeFilters(filters)

  let query = supabase.from("complaints").select("*", { count: "exact" })

  if (studentId) query = query.eq("student_id", studentId)
  if (normalized.studentId) query = query.eq("student_id", normalized.studentId)
  if (normalized.status) query = query.eq("status", normalized.status)
  if (normalized.priority) query = query.eq("priority", normalized.priority)
  if (normalized.categoryId) query = query.eq("category_id", normalized.categoryId)
  if (normalized.dateFrom) query = query.gte("created_at", `${normalized.dateFrom}T00:00:00Z`)
  if (normalized.dateTo) query = query.lte("created_at", `${normalized.dateTo}T23:59:59Z`)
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
 * RLS restricts the complaint, responses, history and feedback to the owner
 * (or an admin), so an unknown UUID and someone else's UUID both return null.
 * Actor names are looked up with the service client because student RLS
 * deliberately cannot see admin profiles.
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

  const actorIds = Array.from(
    new Set([
      ...(responses ?? []).map((row) => row.author_id),
      ...(history ?? []).map((row) => row.changed_by),
    ])
  )
  const names = new Map<string, string>()
  if (actorIds.length > 0) {
    const service = createServiceClient()
    const { data: profiles } = await service
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds)
    for (const profile of profiles ?? []) {
      names.set(profile.id, profile.full_name)
    }
  }

  return {
    complaint,
    responses: (responses ?? []).map((row) => ({
      ...row,
      authorName: names.get(row.author_id) ?? "Administrator",
    })),
    history: (history ?? []).map((row) => ({
      ...row,
      actorName: names.get(row.changed_by) ?? "CampusCare",
    })),
    feedback,
  }
}
