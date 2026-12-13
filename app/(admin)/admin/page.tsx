import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { Inbox } from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { StatStrip } from "@/components/layout/stat-strip"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/dal"
import { formatDate } from "@/lib/format"
import { getAdminDashboard } from "@/lib/queries/admin"

export const metadata: Metadata = { title: "Admin dashboard" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface shadow-xs"

/** Admin landing: live counts plus the newest complaints that need attention. */
export default async function AdminDashboardPage() {
  await connection()
  await requireAdmin()
  const dashboard = await getAdminDashboard()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Complaint overview"
        description="Everything received by the administration, in one place."
        actions={
          <Button nativeButton={false} render={<Link href="/admin/complaints" />}>
            All complaints
          </Button>
        }
      />

      <StatStrip
        items={[
          { label: "Open", value: dashboard.open, hint: "Need attention" },
          { label: "Total complaints", value: dashboard.total, hint: "All time" },
          { label: "Resolved", value: dashboard.resolved, hint: "Closed successfully" },
          { label: "Awaiting feedback", value: dashboard.awaitingFeedback, hint: "Terminal, not rated" },
        ]}
      />

      <section className={PANEL}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-h3 text-ink-900">Newest complaints</h2>
          <span className="text-meta text-ink-500">{dashboard.rejected} rejected</span>
        </div>
        {dashboard.recent.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No complaints yet"
            description="As soon as a student submits a complaint it will appear here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {dashboard.recent.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <Link
                  href={`/admin/complaints/${row.id}`}
                  className="rounded-sm font-mono text-mono-id text-brand-700 hover:underline"
                >
                  {row.complaint_no}
                </Link>
                <Link
                  href={`/admin/complaints/${row.id}`}
                  className="min-w-0 flex-1 truncate rounded-sm text-body font-medium text-ink-900 hover:text-brand-700"
                >
                  {row.title}
                </Link>
                <span className="text-meta text-ink-500">{row.studentName}</span>
                <PriorityBadge priority={row.priority} />
                <StatusBadge status={row.status} />
                <time dateTime={row.created_at} className="text-meta text-ink-500">
                  {formatDate(row.created_at)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
