import { cn } from "cn"

import { StatusBadge } from "@/components/complaints/status-badge"
import {
  STATUS_DOT_CLASS,
  type ComplaintStatus,
} from "@/lib/constants"
import { formatDateTime, toDate, type DateInput } from "@/lib/format"

export type TimelineEntry = {
  id: string
  fromStatus: ComplaintStatus | null
  toStatus: ComplaintStatus
  actorName?: string | null
  createdAt: DateInput
  note?: string | null
}

/**
 * Design.md §25 — vertical rail: 12 px dot, 1 px line, each step = status,
 * actor, timestamp, note. Renders `complaint_history` verbatim; it never
 * invents or reorders events.
 */
export function StatusTimeline({
  entries,
  className,
}: {
  entries: TimelineEntry[]
  className?: string
}) {
  return (
    <ol aria-label="Complaint timeline" className={cn("relative", className)}>
      {entries.map((entry, index) => {
        const isLast = index === entries.length - 1
        return (
          <li key={entry.id} className="relative pb-6 pl-6 last:pb-0">
            {!isLast ? (
              <span
                aria-hidden="true"
                className="absolute top-3 bottom-0 left-[5px] w-px bg-line"
              />
            ) : null}
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1.5 left-0 size-3 rounded-full",
                STATUS_DOT_CLASS[entry.toStatus]
              )}
            />
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={entry.toStatus} />
              <time
                dateTime={toDate(entry.createdAt).toISOString()}
                className="text-meta text-ink-500"
              >
                {formatDateTime(entry.createdAt)}
              </time>
            </div>
            <p className="mt-1 text-label text-ink-700">
              {entry.actorName ?? "CampusCare"}
              {entry.fromStatus
                ? ` · ${entry.fromStatus} → ${entry.toStatus}`
                : " · Complaint created"}
            </p>
            {entry.note ? (
              <p className="mt-1 text-body text-ink-500">{entry.note}</p>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
