import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { ArrowUpRight, Inbox } from "lucide-react"

import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { StatStrip } from "@/components/layout/stat-strip"
import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/dal"
import { formatDate, formatDateTime } from "@/lib/format"
import { getStudentDashboard } from "@/lib/queries/student-dashboard"

export const metadata: Metadata = { title: "Dashboard" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface shadow-xs"

/** PRD §9 / Design.md §26.1 — live student overview: figures, cases, activity. */
export default async function DashboardPage() {
  await connection()
  const user = await requireUser()
  const dashboard = await getStudentDashboard(user.id)
  const firstName = user.fullName.split(" ")[0]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Your complaints, all in one place."
        actions={
          <Button nativeButton={false} render={<Link href="/complaints/new" />}>
            Submit complaint
          </Button>
        }
      />

      <StatStrip
        items={[
          { label: "Open complaints", value: dashboard.open, hint: "In progress" },
          {
            label: "Awaiting your feedback",
            value: dashboard.awaitingFeedback,
            hint: "Rate a closed case",
          },
          { label: "Resolved", value: dashboard.resolved, hint: "All time" },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <section className={`${PANEL} xl:col-span-2`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-h3 text-ink-900">Recent complaints</h2>
            <Link
              href="/complaints"
              className="rounded-sm text-meta text-brand-700 hover:underline"
            >
              View all
            </Link>
          </div>
          {dashboard.recent.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No complaints yet"
              description="Submit your first complaint to follow it from submission to resolution."
              action={
                <Button nativeButton={false} render={<Link href="/complaints/new" />}>
                  Submit your first complaint
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {dashboard.recent.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/complaints/${item.id}`}
                    className="flex flex-wrap items-center gap-2 px-4 py-3 hover:bg-surface-alt"
                  >
                    <span className="font-mono text-mono-id text-ink-500">
                      {item.complaint_no}
                    </span>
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

        <section className={PANEL}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-h3 text-ink-900">Latest activity</h2>
            <Link
              href="/notifications"
              className="rounded-sm text-meta text-brand-700 hover:underline"
            >
              All updates
            </Link>
          </div>
          {dashboard.activity.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No activity yet"
              description="Status changes and replies will appear here."
              className="py-10"
            />
          ) : (
            <ul className="divide-y divide-line">
              {dashboard.activity.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.complaint_id ? `/complaints/${item.complaint_id}` : "/notifications"}
                    className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-alt"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-medium text-ink-900">{item.title}</span>
                      {!item.is_read ? (
                        <span className="size-1.5 rounded-full bg-brand-700" aria-label="Unread" />
                      ) : null}
                    </span>
                    {item.body ? (
                      <span className="line-clamp-2 text-meta text-ink-500">{item.body}</span>
                    ) : null}
                    <span className="text-meta text-ink-500">
                      {formatDateTime(item.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
