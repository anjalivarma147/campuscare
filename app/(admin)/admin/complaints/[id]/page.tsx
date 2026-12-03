import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CircleAlert } from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { StatusTimeline } from "@/components/complaints/status-timeline"
import { ComplaintTabs } from "@/components/complaints/complaint-tabs"
import { ResponseComposer, StatusControl } from "@/components/admin/status-control"
import { Breadcrumbs } from "@/components/layout/breadcrumbs"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/dal"
import { formatDateTime } from "@/lib/format"
import { getComplaintDetail } from "@/lib/queries/complaints"
import { getAllCategories } from "@/lib/queries/admin"

export const metadata: Metadata = { title: "Complaint review" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface p-5 shadow-xs"

export default async function AdminComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()
  await requireAdmin()
  const { id } = await params
  const detail = await getComplaintDetail(id)
  if (!detail) notFound()

  const { complaint, responses, history, feedback } = detail
  const categories = await getAllCategories()
  const category = categories.find((c) => c.id === complaint.category_id)

  const overview = (
    <div className="flex flex-col gap-6">
      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Complaint</h2>
        <p className="mt-3 whitespace-pre-wrap text-body-lg text-ink-700">
          {complaint.description}
        </p>
        <p className="mt-3 text-meta text-ink-500">
          Filed {formatDateTime(complaint.created_at)} · {category?.name ?? "Category"}
        </p>
      </section>

      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Response thread</h2>
        {responses.length === 0 ? (
          <p className="mt-2 text-body text-ink-500">No responses yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {responses.map((response) => (
              <li key={response.id} className="rounded-sm bg-surface-alt p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-label font-medium text-ink-900">{response.authorName}</span>
                  <time dateTime={response.created_at} className="text-meta text-ink-500">
                    {formatDateTime(response.created_at)}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-body text-ink-700">{response.body}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 border-t border-line pt-5">
          <ResponseComposer complaintId={complaint.id} />
        </div>
      </section>
    </div>
  )

  const timeline = (
    <section className={PANEL}>
      <StatusTimeline
        entries={history.map((entry) => ({
          id: entry.id,
          fromStatus: entry.from_status,
          toStatus: entry.to_status,
          actorName: entry.actorName,
          createdAt: entry.created_at,
          note: entry.note,
        }))}
      />
    </section>
  )

  const feedbackPanel = (
    <section className={PANEL}>
      {feedback ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-h3 text-ink-900">Student feedback</h2>
          <p className="text-body text-ink-700">{feedback.rating} out of 5</p>
          {feedback.comment ? <p className="text-body text-ink-500">{feedback.comment}</p> : null}
        </div>
      ) : (
        <EmptyState icon={CircleAlert} title="No feedback yet" />
      )}
    </section>
  )

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "All complaints", href: "/admin/complaints" },
          { label: complaint.complaint_no, mono: true },
        ]}
      />
      <PageHeader
        title={complaint.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-mono-id text-ink-500">{complaint.complaint_no}</span>
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
          </span>
        }
        actions={
          <Button nativeButton={false} variant="outline" render={<Link href="/admin/complaints" />}>
            Back to queue
          </Button>
        }
      />
      <section className={PANEL}>
        <StatusControl complaintId={complaint.id} status={complaint.status} />
      </section>
      <ComplaintTabs overview={overview} timeline={timeline} feedback={feedbackPanel} />
    </div>
  )
}
