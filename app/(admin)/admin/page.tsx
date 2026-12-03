import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowUpRight, CircleAlert } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { StatStrip } from "@/components/layout/stat-strip"
import { StatusBadge } from "@/components/complaints/status-badge"
import { PriorityBadge } from "@/components/complaints/priority-badge"
import { EmptyState } from "@/components/layout/empty-state"
import { ChartPanel } from "@/components/charts/chart-panel"
import { VolumeChart } from "@/components/charts/volume-chart"
import { StatusDonut } from "@/components/charts/status-donut"
import { PeriodSelect } from "@/components/charts/period-select"
import { Button } from "@/components/ui/button"
import { COMPLAINT_STATUSES, normalizePeriod } from "@/lib/constants"
import { requireAdmin } from "@/lib/dal"
import { getAdminStats, getNeedsAttention } from "@/lib/queries/admin"
import { getAnalytics } from "@/lib/queries/analytics"
import { formatDate, formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Admin dashboard" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface shadow-xs"

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const period = normalizePeriod(one(params.period))
  const [stats, attention, analytics] = await Promise.all([
    getAdminStats(),
    getNeedsAttention(),
    getAnalytics(period),
  ])

  const caption = `Last ${period} days · updated ${formatDateTime(new Date())}`
  const slices = COMPLAINT_STATUSES.map((status) => ({
    status,
    count: analytics.statusCounts[status],
  })).filter((slice) => slice.count > 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Every complaint filed by students, in one workspace."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Suspense fallback={<div className="h-9 w-40" />}>
              <PeriodSelect />
            </Suspense>
            <Button variant="outline" render={<Link href="/admin/complaints" />}>
              All complaints
            </Button>
          </div>
        }
      />

      <StatStrip
        items={[
          {
            label: "Open complaints",
            value: stats.open,
            hint: "Need a decision",
          },
          {
            label: "Resolved in 30 days",
            value: stats.resolved30d,
          },
          {
            label: "Avg. resolution",
            value: stats.avgResolutionDays === null ? "—" : `${stats.avgResolutionDays} d`,
          },
          { label: "Reopen rate", value: `${stats.reopenRate}%` },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartPanel title="Complaint volume" caption={caption}>
            <VolumeChart data={analytics.volume} />
          </ChartPanel>
        </div>
        <ChartPanel title="By status" caption={caption}>
          {slices.length === 0 ? (
            <p className="flex h-[220px] items-center justify-center text-body text-ink-500">
              No complaints in this period
            </p>
          ) : (
            <StatusDonut data={slices} total={analytics.total} />
          )}
        </ChartPanel>
      </div>

      <section className={PANEL}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-h3 text-ink-900">Needs attention</h2>
          <Link href="/admin/complaints" className="rounded-sm text-meta text-brand-700 hover:underline">
            View all
          </Link>
        </div>
        {attention.length === 0 ? (
          <EmptyState
            icon={CircleAlert}
            title="Nothing needs attention"
            description="New complaints will appear here for triage."
          />
        ) : (
          <ul className="divide-y divide-line">
            {attention.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/admin/complaints/${item.id}`}
                  className="flex flex-wrap items-center gap-2 px-4 py-3 hover:bg-surface-alt"
                >
                  <span className="font-mono text-mono-id text-ink-500">{item.complaint_no}</span>
                  <span className="min-w-0 flex-1 truncate text-body font-medium text-ink-900">
                    {item.title}
                  </span>
                  <PriorityBadge priority={item.priority} />
                  <StatusBadge status={item.status} />
                  <span className="text-meta text-ink-500">{formatDate(item.created_at)}</span>
                  <ArrowUpRight aria-hidden="true" className="size-3.5 text-ink-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
