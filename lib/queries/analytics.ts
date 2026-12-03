import "server-only"

import { format } from "date-fns"

import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  type AnalyticsPeriod,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/lib/constants"
import { createClient } from "@/lib/supabase/server"

/**
 * Design.md §16 / Tasks 3.16 — every number comes from a date-ranged query,
 * never from a placeholder. The date range is applied in SQL (`.gte`) so a
 * period change never pulls the whole complaints table into the app.
 */

export type AnalyticsData = {
  periodDays: AnalyticsPeriod
  from: string
  total: number
  statusCounts: Record<ComplaintStatus, number>
  volume: Array<{ date: string; label: string; count: number }>
  categories: Array<{ id: string; name: string; count: number }>
  priorities: Array<{ priority: ComplaintPriority; count: number }>
  avgResolutionDays: number | null
  reopenRate: number
  resolutionTrend: Array<{ date: string; label: string; days: number | null }>
}

const DAY_MS = 86_400_000

export async function getAnalytics(
  periodDays: AnalyticsPeriod = 30
): Promise<AnalyticsData> {
  const supabase = await createClient()
  const fromDate = new Date(Date.now() - periodDays * DAY_MS)
  const from = fromDate.toISOString()

  const [statusCounts, created, categorized, prioritized, resolved, categories] =
    await Promise.all([
      Promise.all(
        COMPLAINT_STATUSES.map(async (status) => {
          const { count } = await supabase
            .from("complaints")
            .select("id", { count: "exact", head: true })
            .eq("status", status)
            .gte("created_at", from)
          return [status, count ?? 0] as const
        })
      ),
      supabase.from("complaints").select("created_at").gte("created_at", from),
      supabase.from("complaints").select("category_id").gte("created_at", from),
      supabase.from("complaints").select("priority").gte("created_at", from),
      supabase
        .from("complaints")
        .select("created_at, resolved_at")
        .eq("status", "Resolved")
        .gte("resolved_at", from),
      supabase.from("categories").select("id, name").order("name"),
    ])

  const counts = Object.fromEntries(statusCounts) as Record<ComplaintStatus, number>
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0)
  const resolvedRows = resolved.data ?? []

  const resolutionDays = resolvedRows.map((row) => {
    const start = new Date(row.created_at).getTime()
    const end = new Date(row.resolved_at ?? row.created_at).getTime()
    return (end - start) / DAY_MS
  })

  // Group resolved complaints by the day they closed, for the trend line.
  const byResolvedDay = new Map<string, number[]>()
  for (const row of resolvedRows) {
    const day = dayKey(row.resolved_at ?? row.created_at)
    const values = byResolvedDay.get(day) ?? []
    values.push(
      (new Date(row.resolved_at ?? row.created_at).getTime() -
        new Date(row.created_at).getTime()) /
        DAY_MS
    )
    byResolvedDay.set(day, values)
  }

  const volumeCounts = new Map<string, number>()
  for (const row of created.data ?? []) {
    const day = dayKey(row.created_at)
    volumeCounts.set(day, (volumeCounts.get(day) ?? 0) + 1)
  }

  const categoryCounts = new Map<string, number>()
  for (const row of categorized.data ?? []) {
    categoryCounts.set(row.category_id, (categoryCounts.get(row.category_id) ?? 0) + 1)
  }

  const priorityCounts = new Map<string, number>()
  for (const row of prioritized.data ?? []) {
    priorityCounts.set(row.priority, (priorityCounts.get(row.priority) ?? 0) + 1)
  }

  const volume: AnalyticsData["volume"] = []
  const resolutionTrend: AnalyticsData["resolutionTrend"] = []
  const startDay = new Date(fromDate)
  startDay.setUTCHours(0, 0, 0, 0)
  for (let i = 0; i < periodDays; i += 1) {
    const day = new Date(startDay.getTime() + i * DAY_MS).toISOString().slice(0, 10)
    const label = format(new Date(`${day}T00:00:00Z`), "d MMM")
    volume.push({ date: day, label, count: volumeCounts.get(day) ?? 0 })
    const values = byResolvedDay.get(day)
    resolutionTrend.push({
      date: day,
      label,
      days:
        values && values.length > 0
          ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
          : null,
    })
  }

  const categoryNames = new Map((categories.data ?? []).map((c) => [c.id, c.name]))
  const categoryBreakdown = Array.from(categoryCounts.entries())
    .map(([id, count]) => ({ id, name: categoryNames.get(id) ?? "Uncategorised", count }))
    .sort((a, b) => b.count - a.count)

  return {
    periodDays,
    from,
    total,
    statusCounts: counts,
    volume,
    categories: categoryBreakdown,
    priorities: COMPLAINT_PRIORITIES.map((priority) => ({
      priority,
      count: priorityCounts.get(priority) ?? 0,
    })),
    avgResolutionDays:
      resolutionDays.length > 0
        ? Math.round((resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length) * 10) / 10
        : null,
    reopenRate:
      counts.Resolved > 0 ? Math.round((counts.Reopened / counts.Resolved) * 100) : 0,
    resolutionTrend,
  }
}

function dayKey(value: string): string {
  return new Date(value).toISOString().slice(0, 10)
}
