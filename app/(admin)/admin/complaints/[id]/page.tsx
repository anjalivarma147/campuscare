import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { CircleAlert, FileText, Star } from "lucide-react"

import { ResponseForm } from "@/components/admin/response-form"
import { StatusControl } from "@/components/admin/status-control"
import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { StatusTimeline } from "@/components/complaints/status-timeline"
import { ComplaintTabs } from "@/components/complaints/complaint-tabs"
import { FeedbackSummary } from "@/components/complaints/feedback-form"
import { Breadcrumbs } from "@/components/layout/breadcrumbs"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/dal"
import { formatDateTime } from "@/lib/format"
import { getAdminComplaintDetail } from "@/lib/queries/admin"

export const metadata: Metadata = { title: "Complaint case file" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface p-5 shadow-xs"

/** The admin case file: full history, reply composer, status control and the student's feedback. */
export default async function AdminComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()
  await requireAdmin()
  const { id } = await params
  const detail = await getAdminComplaintDetail(id)

  if (!detail) {
    return (
      <div className="flex flex-col gap-6">
        <Breadcrumbs items={[{ label: "All complaints", href: "/admin/complaints" }, { label: "Unavailable" }]} />
        <div className={PANEL}>
          <EmptyState
            icon={CircleAlert}
            title="This complaint is not available."
            description="Check the link, or return to the complaints list."
            action={
              <Button nativeButton={false} render={<Link href="/admin/complaints" />}>
                Back to complaints
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  const {
    complaint,
    studentName,
    studentRollNo,
    categoryName,
    responses,
    history,
    feedback,
    attachments,
    allowedNext,
  } = detail

  const overview = (
    <div className="flex flex-col gap-6">
      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Description</h2>
        <p className="mt-3 whitespace-pre-wrap text-body-lg text-ink-700">
          {complaint.description}
        </p>
      </section>

      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Update status</h2>
        <p className="mt-1 text-meta text-ink-500">
          The student is notified automatically when the status changes.
        </p>
        <div className="mt-4">
          <StatusControl
            complaintId={complaint.id}
            allowedNext={allowedNext}
            idPrefix="overview-status"
          />
        </div>
      </section>

      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Supporting documents</h2>
        {attachments.length === 0 ? (
          <p className="mt-2 text-body text-ink-500">No files were attached.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {attachments.map((file) => (
              <li key={file.path}>
                {file.url ? (
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-sm text-body text-brand-700 hover:underline"
                  >
                    <FileText aria-hidden="true" className="size-4" />
                    {file.name}
                    <span className="text-meta text-ink-500">· opens for 15 minutes</span>
                  </a>
                ) : (
                  <span className="text-body text-ink-500">{file.name} · unavailable</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Responses</h2>
        {responses.length === 0 ? (
          <p className="mt-2 text-body text-ink-500">No responses yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-4">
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
          <h3 className="text-h3 text-ink-900">Reply to the student</h3>
          <div className="mt-3">
            <ResponseForm complaintId={complaint.id} />
          </div>
        </div>
      </section>
    </div>
  )

  const timeline = (
    <div className="flex flex-col gap-6">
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
      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Update status</h2>
        <p className="mt-1 text-meta text-ink-500">
          The student is notified automatically when the status changes.
        </p>
        <div className="mt-4">
          <StatusControl
            complaintId={complaint.id}
            allowedNext={allowedNext}
            idPrefix="timeline-status"
          />
        </div>
      </section>
    </div>
  )

  const feedbackPanel = (
    <section className={PANEL}>
      {feedback ? (
        <FeedbackSummary feedback={feedback} />
      ) : (
        <EmptyState
          icon={Star}
          title="No feedback yet"
          description="The student can rate this complaint once it is resolved or rejected. Their rating will appear here."
        />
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
            <span className="text-meta text-ink-500">
              {studentName}
              {studentRollNo ? ` · ${studentRollNo}` : ""} · {categoryName} · filed{" "}
              {formatDateTime(complaint.created_at)}
            </span>
          </span>
        }
      />
      <ComplaintTabs overview={overview} timeline={timeline} feedback={feedbackPanel} />
    </div>
  )
}
