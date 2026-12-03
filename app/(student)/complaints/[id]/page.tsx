import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { CircleAlert, FileText, Star } from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { StatusTimeline } from "@/components/complaints/status-timeline"
import { ComplaintTabs } from "@/components/complaints/complaint-tabs"
import { FeedbackForm } from "@/components/complaints/feedback-form"
import { ReopenDialog } from "@/components/complaints/reopen-dialog"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { Breadcrumbs } from "@/components/layout/breadcrumbs"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "@/lib/format"
import { requireUser } from "@/lib/dal"
import { getComplaintDetail } from "@/lib/queries/complaints"
import { createClient } from "@/lib/supabase/server"
import type { AttachmentMeta } from "@/lib/validators/complaint"

export const metadata: Metadata = { title: "Complaint" }
export const instant = false

const PANEL = "rounded-md border border-line bg-surface p-5 shadow-xs"

export default async function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()
  const { id } = await params
  const detail = await getComplaintDetail(id)

  if (!detail) {
    return (
      <div className="flex flex-col gap-6">
        <Breadcrumbs items={[{ label: "Complaints", href: "/complaints" }, { label: "Unavailable" }]} />
        <div className={PANEL}>
          <EmptyState
            icon={CircleAlert}
            title="This complaint doesn't exist or isn't available to you."
            description="If you filed it, check the ID and try again from your complaints list."
            action={<Button nativeButton={false} render={<Link href="/complaints" />}>Back to complaints</Button>}
          />
        </div>
      </div>
    )
  }

  const { complaint, responses, history, feedback } = detail
  const viewer = await requireUser()
  const isOwner = viewer.role === "student" && complaint.student_id === viewer.id
  const canReopen = isOwner && ["Resolved", "Rejected"].includes(complaint.status)
  const supabase = await createClient()
  const [{ data: category }] = await Promise.all([
    supabase.from("categories").select("name").eq("id", complaint.category_id).maybeSingle(),
  ])

  const attachments = complaint.attachments as unknown as AttachmentMeta[]
  const signed = await Promise.all(
    attachments.map(async (file) => {
      const { data } = await supabase.storage
        .from("attachments")
        .createSignedUrl(file.path, 900)
      return { ...file, url: data?.signedUrl }
    })
  )

  const overview = (
    <div className="flex flex-col gap-6">
      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Description</h2>
        <p className="mt-3 whitespace-pre-wrap text-body-lg text-ink-700">
          {complaint.description}
        </p>
      </section>

      <section className={PANEL}>
        <h2 className="text-h3 text-ink-900">Supporting documents</h2>
        {signed.length === 0 ? (
          <p className="mt-2 text-body text-ink-500">No files were attached.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {signed.map((file) => (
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
        <h2 className="text-h3 text-ink-900">Administrator responses</h2>
        {responses.length === 0 ? (
          <p className="mt-2 text-body text-ink-500">
            No responses yet. You will be notified when an administrator replies.
          </p>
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
          <h2 className="text-h3 text-ink-900">Your feedback</h2>
          <div className="flex items-center gap-1" aria-label={`${feedback.rating} out of 5 stars`}>
            {Array.from({ length: 5 }).map((_, index) => (
              <Star
                key={index}
                aria-hidden="true"
                className={`size-4 ${index < feedback.rating ? "fill-current text-warning-600" : "text-ink-300"}`}
              />
            ))}
          </div>
          {feedback.comment ? <p className="text-body text-ink-700">{feedback.comment}</p> : null}
          <p className="text-meta text-ink-500">Your feedback is on record and cannot be edited.</p>
        </div>
      ) : isOwner ? (
        <div className="flex flex-col gap-4">
          <h2 className="text-h3 text-ink-900">Share your feedback</h2>
          <p className="text-body text-ink-500">
            Rate how this was handled. You can only submit feedback once.
          </p>
          <FeedbackForm complaintId={complaint.id} />
        </div>
      ) : (
        <EmptyState
          icon={Star}
          title="Feedback is available to the student who filed this complaint"
        />
      )}
    </section>
  )

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Complaints", href: "/complaints" },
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
              {category?.name ?? "Category"} · filed {formatDateTime(complaint.created_at)}
            </span>
          </span>
        }
        actions={
          canReopen ? <ReopenDialog complaintId={complaint.id} /> : undefined
        }
      />
      <ComplaintTabs overview={overview} timeline={timeline} feedback={feedbackPanel} />
    </div>
  )
}
