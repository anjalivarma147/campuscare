import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { AdminComplaintFilters } from "@/components/admin/admin-complaint-filters"
import { ExportCsvButton } from "@/components/admin/export-csv-button"
import {
  CategoryBreakdownPanel,
  PriorityMixPanel,
  ResolutionTimePanel,
  StatusDistributionPanel,
  VolumeTrendPanel,
} from "@/components/admin/reports-panels"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { formatDate } from "@/lib/format"
import { getAdminReportData } from "@/lib/queries/admin-reports"
import { getActiveCategories } from "@/lib/queries/complaints"

export const metadata: Metadata = { title: "Reports & analytics" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** Design.md §26.3 — URL-driven filters, CSS charts and a full filtered CSV. */
export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const [categories, report] = await Promise.all([
    getActiveCategories(),
    getAdminReportData({
      filters: {
        search: one(params.q),
        student: one(params.student),
        status: one(params.status),
        categoryId: one(params.category),
        priority: one(params.priority),
      },
    }),
  ])

  const { analytics, rows } = report
  const updated = formatDate(new Date())
  const allTimeCaption = `All time · ${analytics.total} ${
    analytics.total === 1 ? "complaint" : "complaints"
  } · updated ${updated}`
  const volumeCaption = `Last 30 days · updated ${updated}`
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports & analytics"
        description="Live charts and a CSV of every complaint matching your filters."
        actions={
          <ExportCsvButton rows={rows} filename={`campuscare-complaints-${today}.csv`} />
        }
      />

      <div className="rounded-md border border-line bg-surface p-4 shadow-xs">
        <Suspense fallback={<div className="h-[38px]" />}>
          <AdminComplaintFilters categories={categories} />
        </Suspense>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <VolumeTrendPanel volume={analytics.volume} caption={volumeCaption} />
        <StatusDistributionPanel statuses={analytics.statuses} caption={allTimeCaption} />
        <CategoryBreakdownPanel categories={analytics.categories} caption={allTimeCaption} />
        <PriorityMixPanel priorities={analytics.priorities} caption={allTimeCaption} />
        <ResolutionTimePanel
          averageResolutionDays={analytics.averageResolutionDays}
          resolvedCount={analytics.resolvedCount}
          caption={allTimeCaption}
          className="lg:col-span-2"
        />
      </div>
    </div>
  )
}
