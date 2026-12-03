import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { ChartNoAxesCombined } from "lucide-react"

import { ComplaintFilters } from "@/components/complaints/complaint-filters"
import { ChartPanel } from "@/components/charts/chart-panel"
import { CategoryChart } from "@/components/charts/category-chart"
import { PriorityChart } from "@/components/charts/priority-chart"
import { ResolutionChart } from "@/components/charts/resolution-chart"
import { StatusDonut } from "@/components/charts/status-donut"
import { PeriodSelect } from "@/components/charts/period-select"
import { CsvExportButton } from "@/components/admin/csv-export-button"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { COMPLAINT_STATUSES, normalizePeriod } from "@/lib/constants"
import { requireAdmin } from "@/lib/dal"
import { getActiveCategories } from "@/lib/queries/complaints"
import {
  findStudentIdsByName,
  getExportRows,
  getStudentOptions,
} from "@/lib/queries/admin"
import { getAnalytics } from "@/lib/queries/analytics"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Reports & analytics" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const search = one(params.q)
  const period = normalizePeriod(one(params.period))

  const filters = {
    search,
    status: one(params.status),
    categoryId: one(params.category),
    priority: one(params.priority),
    studentId: one(params.student),
    dateFrom: one(params.from),
    dateTo: one(params.to),
  }

  const studentIds = await findStudentIdsByName(search ?? "")
  const [categories, students, exportRows, analytics] = await Promise.all([
    getActiveCategories(),
    getStudentOptions(),
    getExportRows({ ...filters, studentIds }),
    getAnalytics(period),
  ])

  const caption = `Last ${period} days · updated ${formatDateTime(new Date())}`
  const slices = COMPLAINT_STATUSES.map((status) => ({
    status,
    count: analytics.statusCounts[status],
  })).filter((slice) => slice.count > 0)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports & analytics"
        description="Live counts and a CSV of the complaints matching your filters."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Suspense fallback={<div className="h-9 w-40" />}>
              <PeriodSelect />
            </Suspense>
            <CsvExportButton
              rows={exportRows}
              count={exportRows.length}
              filename={`campuscare-complaints-${today}.csv`}
              variant="default"
            />
          </div>
        }
      />

      <div className="rounded-md border border-line bg-surface p-4 shadow-xs">
        <Suspense fallback={<div className="h-[38px]" />}>
          <ComplaintFilters categories={categories} students={students} showDate />
        </Suspense>
      </div>

      {analytics.total === 0 ? (
        <EmptyState
          icon={ChartNoAxesCombined}
          title="No complaints in this period"
          description="Change the period or clear a filter to see activity."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartPanel title="Complaints by category" caption={caption}>
            <CategoryChart data={analytics.categories} />
          </ChartPanel>
          <ChartPanel title="Priority mix" caption={caption}>
            <PriorityChart data={analytics.priorities} />
          </ChartPanel>
          <ChartPanel title="Resolution time" caption={caption}>
            <ResolutionChart data={analytics.resolutionTrend} />
          </ChartPanel>
          <ChartPanel title="By status" caption={caption}>
            <StatusDonut data={slices} total={analytics.total} />
          </ChartPanel>
        </div>
      )}
    </div>
  )
}
