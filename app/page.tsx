import Link from "next/link"
import {
  BellRing,
  Check,
  Hash,
  Inbox,
  Lock,
  ShieldCheck,
} from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { StatusTimeline } from "@/components/complaints/status-timeline"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { Button } from "@/components/ui/button"

/**
 * Design.md Â§26.1 â€” landing page (Persuade surface): hero with the product's
 * own timeline motif, three proof points separated by rules, an admin band,
 * and the dark footer. No gradients, no illustrations, no invented stats.
 */

const TIMELINE = [
  {
    id: "submitted",
    fromStatus: null,
    toStatus: "Submitted" as const,
    actorName: "Anjali Verma",
    createdAt: "2026-06-12T09:02:00",
    note: "Water supply to Block C has been off since Monday morning.",
  },
  {
    id: "under-review",
    fromStatus: "Submitted" as const,
    toStatus: "Under Review" as const,
    actorName: "Dr. R. Menon",
    createdAt: "2026-06-12T14:20:00",
    note: "Assigned to the hostel maintenance team â€” plumber scheduled.",
  },
  {
    id: "in-progress",
    fromStatus: "Under Review" as const,
    toStatus: "In Progress" as const,
    actorName: "Dr. R. Menon",
    createdAt: "2026-06-13T10:00:00",
    note: null,
  },
  {
    id: "resolved",
    fromStatus: "In Progress" as const,
    toStatus: "Resolved" as const,
    actorName: "Dr. R. Menon",
    createdAt: "2026-06-14T16:45:00",
    note: "Leak repaired and supply restored to all floors.",
  },
]

const PROOF = [
  {
    icon: Hash,
    title: "Track by ID",
    body: "Every complaint gets a permanent CC-number. Search it any time and pick the case file up where it left off.",
  },
  {
    icon: BellRing,
    title: "Real updates",
    body: "Status changes and administrator replies arrive in the notification bell â€” no refreshing, no chasing.",
  },
  {
    icon: Lock,
    title: "Private by design",
    body: "Complaints and attachments are visible only to you and college administrators.",
  },
]

const ADMIN_POINTS = [
  "One queue for every complaint, filtered by status, category, priority and student.",
  "The full case history beside each decision â€” actor, timestamp and note.",
  "Counts, trends and CSV export that match the table you are looking at.",
]

const PREVIEW_ROWS = [
  {
    no: "CC-2026-004281",
    title: "Hostel water supply broken for 3 days",
    priority: "High" as const,
    status: "In Progress" as const,
    filed: "12 Jun",
  },
  {
    no: "CC-2026-004276",
    title: "Library Wi-Fi disconnects every evening",
    priority: "Medium" as const,
    status: "Under Review" as const,
    filed: "11 Jun",
  },
]

export default function Home() {
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 py-14 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:py-24">
          <div className="flex flex-col items-start gap-6">
            <h1 className="max-w-xl text-display-sm text-ink-900 md:text-display">
              Every complaint, accounted for.
            </h1>
            <p className="max-w-lg text-body-lg text-ink-500">
              Submit once, get a real complaint ID, and follow the case file
              from Submitted to Resolved â€” with a permanent record of every
              step.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" nativeButton={false} render={<Link href="/register" />}>
                Register as a student
              </Button>
              <Button
                size="lg"
                variant="outline"
                render={<a href="#how-it-works" />}
              >
                See how it works
              </Button>
            </div>
            <p className="flex items-center gap-2 text-meta text-ink-500">
              <ShieldCheck aria-hidden="true" className="size-4 text-brand-700" />
              Complaints are visible only to you and college administrators.
            </p>
          </div>

          {/* The hero visual is the product's own motif: a live case file. */}
          <div
            id="how-it-works"
            className="w-full scroll-mt-24 rounded-md border border-line bg-surface p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
              <span className="font-mono text-mono-id text-ink-700">
                CC-2026-004281
              </span>
              <span aria-hidden="true" className="text-ink-300">
                Â·
              </span>
              <span className="text-label text-ink-700">Hostel</span>
              <PriorityBadge priority="High" className="ml-auto" />
            </div>
            <p className="pt-4 text-h3 text-ink-900">
              Hostel water supply broken for 3 days
            </p>
            <StatusTimeline entries={TIMELINE} className="mt-5" />
          </div>
        </section>

        {/* Proof points â€” dividers, not cards */}
        <section id="features" className="border-y border-line">
          <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-line md:px-6">
            {PROOF.map((point) => (
              <div
                key={point.title}
                className="flex flex-col gap-2 md:px-8 md:first:pl-0 md:last:pr-0"
              >
                <point.icon
                  aria-hidden="true"
                  className="size-5 text-brand-700"
                  strokeWidth={1.75}
                />
                <h2 className="text-h3 text-ink-900">{point.title}</h2>
                <p className="max-w-sm text-body text-ink-500">{point.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Admin band */}
        <section id="for-admins" className="bg-canvas">
          <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 py-16 md:px-6 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <h2 className="text-h1 text-ink-900">
                Built for the people who answer.
              </h2>
              <p className="max-w-lg text-body text-ink-500">
                Administrators see every complaint in one workspace, move it
                through the allowed statuses, and leave a reply the student can
                act on.
              </p>
              <ul className="flex flex-col gap-3">
                {ADMIN_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-body text-ink-700">
                    <Check
                      aria-hidden="true"
                      className="mt-1 size-4 shrink-0 text-success-600"
                    />
                    {point}
                  </li>
                ))}
              </ul>
              <div>
                <Button variant="outline" nativeButton={false} render={<Link href="/login" />}>
                  Admin sign in
                </Button>
              </div>
            </div>

            <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <p className="text-h3 text-ink-900">All complaints</p>
                <span className="flex items-center gap-1.5 text-meta text-ink-500">
                  <Inbox aria-hidden="true" className="size-3.5" />
                  Newest first
                </span>
              </div>
              <ul className="divide-y divide-line">
                {PREVIEW_ROWS.map((row) => (
                  <li key={row.no} className="flex flex-col gap-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-mono-id text-ink-700">
                        {row.no}
                      </span>
                      <span className="ml-auto text-meta text-ink-500">
                        {row.filed}
                      </span>
                    </div>
                    <p className="text-body font-medium text-ink-900">
                      {row.title}
                    </p>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={row.priority} />
                      <StatusBadge status={row.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
