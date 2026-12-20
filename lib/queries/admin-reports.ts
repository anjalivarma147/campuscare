import "server-only"

import { format } from "date-fns"

import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/lib/constants"
import type { AdminComplaintsFilters } from "@/lib/queries/admin"
import { buildSearchFilter, normalizeFilters } from "@/lib/queries/complaints"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type ReportRow = Pick<
  ComplaintRow,
  "complaint_no" | "created_at" | "student_id" | "category_id" | "priority" | "status" | "resolved_at"
>
type Supabase = Awaited<ReturnType<typeof createClient>>

const UUID = /^[0-9a-f-]{36}$/i
const DAY_MS = 86_400_000
const BATCH_SIZE = 1000
const REPORT_COLUMNS = "complaint_no, created_at, student_id, category_id, priority, status, resolved_at"

/** PRD §19 — the exact CSV column order, all values already serialised as strings. */
export type ReportCsvRow = {
  complaint_no: string
  created_at: string
  student: string
  category: string
  priority: string
  status: string
  resolved_at: string
  days_to_resolve: string
}

export type ReportAnalytics = {
  total: number
  statuses: Array<{ status: ComplaintStatus; count: number }>
  volume: Array<{ date: string; label: string; count: number }>
  categories: Array<{ name: string; count: number }>
  priorities: Array<{ priority: ComplaintPriority; count: number }>
  averageResolutionDays: number | null
  resolvedCount: number
}

export type AdminReportData = {
  /** Every filtered complaint, not just one table page — consumed by the CSV button. */
  rows: ReportCsvRow[]
  analytics: ReportAnalytics
}

/** Names for the ids actually referenced by the filtered rows (inactive categories included). */
async function studentNames(supabase: Supabase, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].filter((id) => UUID.test(id))
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase.from("profiles").select("id, full_name").in("id", unique)
  if (error) throw new Error("Could not load student names")
  return new Map((data ?? []).map((row) => [row.id, row.full_name]))
}

async function categoryNames(supabase: Supabase, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].filter((id) => UUID.test(id))
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase.from("categories").select("id, name").in("id", unique)
  if (error) throw new Error("Could not load category names")
  return new Map((data ?? []).map((row) => [row.id, row.name]))
}

/**
 * Mirrors `getAdminComplaintsPage` exactly: same normalisation, student-name
 * lookup, category/status/priority filters and complaint_no/title search —
 * only the pagination is dropped so the export spans every matching page.
 */
async function fetchFilteredRows(
  supabase: Supabase,
  filters: AdminComplaintsFilters
): Promise<ReportRow[]> {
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
  if (studentIds !== undefined && studentIds.length === 0) return []

  const search = buildSearchFilter(normalized)
  const rows: ReportRow[] = []
  for (let offset = 0; ; offset += BATCH_SIZE) {
    let query = supabase.from("complaints").select(REPORT_COLUMNS)
    if (studentIds) query = query.in("student_id", studentIds)
    if (normalized.status) query = query.eq("status", normalized.status)
    if (normalized.priority) query = query.eq("priority", normalized.priority)
    if (normalized.categoryId) query = query.eq("category_id", normalized.categoryId)
    if (search) query = query.or(search)

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + BATCH_SIZE - 1)
    if (error) throw new Error("Could not build the report")

    const batch = (data ?? []) as ReportRow[]
    rows.push(...batch)
    if (batch.length < BATCH_SIZE) break
  }
  return rows
}

function resolutionDays(row: ReportRow): number | null {
  if (!row.resolved_at) return null
  const start = new Date(row.created_at).getTime()
  const end = new Date(row.resolved_at).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null
  return Math.round(((end - start) / DAY_MS) * 10) / 10
}

function toCsvRow(
  row: ReportRow,
  students: Map<string, string>,
  categories: Map<string, string>
): ReportCsvRow {
  const days = resolutionDays(row)
  return {
    complaint_no: row.complaint_no,
    created_at: row.created_at,
    student: students.get(row.student_id) ?? "Student",
    category: categories.get(row.category_id) ?? "Category",
    priority: row.priority,
    status: row.status,
    resolved_at: row.resolved_at ?? "",
    days_to_resolve: days === null ? "" : String(days),
  }
}

function dayKey(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10)
}

/** Last 30 UTC days including today, with zero-filled buckets. */
function lastThirtyDays(counts: Map<string, number>): ReportAnalytics["volume"] {
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(today.getTime() - (29 - index) * DAY_MS).toISOString().slice(0, 10)
    return {
      date,
      label: format(new Date(`${date}T00:00:00Z`), "d MMM"),
      count: counts.get(date) ?? 0,
    }
  })
}

function buildAnalytics(rows: ReportRow[], categories: Map<string, string>): ReportAnalytics {
  const statusCounts = new Map<ComplaintStatus, number>(COMPLAINT_STATUSES.map((s) => [s, 0]))
  const priorityCounts = new Map<ComplaintPriority, number>(COMPLAINT_PRIORITIES.map((p) => [p, 0]))
  const categoryCounts = new Map<string, number>()
  const volumeCounts = new Map<string, number>()
  const resolvedDays: number[] = []

  for (const row of rows) {
    statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1)
    priorityCounts.set(row.priority, (priorityCounts.get(row.priority) ?? 0) + 1)
    const category = categories.get(row.category_id) ?? "Uncategorised"
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1)
    const day = dayKey(row.created_at)
    if (day) volumeCounts.set(day, (volumeCounts.get(day) ?? 0) + 1)
    const days = resolutionDays(row)
    if (days !== null) resolvedDays.push(days)
  }

  return {
    total: rows.length,
    statuses: COMPLAINT_STATUSES.map((status) => ({ status, count: statusCounts.get(status) ?? 0 })),
    volume: lastThirtyDays(volumeCounts),
    categories: [...categoryCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    priorities: COMPLAINT_PRIORITIES.map((priority) => ({
      priority,
      count: priorityCounts.get(priority) ?? 0,
    })),
    averageResolutionDays:
      resolvedDays.length > 0
        ? Math.round((resolvedDays.reduce((sum, value) => sum + value, 0) / resolvedDays.length) * 10) / 10
        : null,
    resolvedCount: resolvedDays.length,
  }
}

/**
 * One filtered read feeds both the charts and the CSV, so the exported row
 * count can never drift from the numbers shown on the page. requireAdmin()
 * must have run before this call; RLS grants the cross-student reads.
 */
export async function getAdminReportData(
  input: AdminComplaintsFilters | { filters: AdminComplaintsFilters }
): Promise<AdminReportData> {
  const filters = unwrapFilters(input)
  const supabase = await createClient()
  const rows = await fetchFilteredRows(supabase, filters)
  const [students, categories] = await Promise.all([
    studentNames(supabase, rows.map((row) => row.student_id)),
    categoryNames(supabase, rows.map((row) => row.category_id)),
  ])

  return {
    rows: rows.map((row) => toCsvRow(row, students, categories)),
    analytics: buildAnalytics(rows, categories),
  }
}

/** PRD §19 — convenience wrapper for callers that only need the export rows. */
export async function getAdminExportRows(
  input: AdminComplaintsFilters | { filters: AdminComplaintsFilters }
): Promise<ReportCsvRow[]> {
  return (await getAdminReportData(input)).rows
}

function unwrapFilters(
  input: AdminComplaintsFilters | { filters: AdminComplaintsFilters }
): AdminComplaintsFilters {
  return "filters" in input ? input.filters : input
}
