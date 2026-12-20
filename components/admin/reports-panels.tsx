import type { ReactNode } from "react"
import { cn } from "cn"

import {
  PRIORITY_DOT_CLASS,
  STATUS_DOT_CLASS,
} from "@/lib/constants"
import type { ReportAnalytics } from "@/lib/queries/admin-reports"

/**
 * Design.md §16/§26 — report charts rendered entirely with CSS grid/flex
 * bars and the tokens from globals.css. No charting dependency, no client
 * boundary: these panels only present the data the server already computed.
 */
const PANEL = "flex flex-col rounded-md border border-line bg-surface p-4 shadow-xs"
const NO_DATA = "py-6 text-body text-ink-500"

function ReportPanel({
  title,
  caption,
  children,
  className,
}: {
  title: string
  caption: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn(PANEL, className)}>
      <div className="flex flex-col gap-1">
        <h2 className="text-h3 text-ink-900">{title}</h2>
        <p className="truncate text-meta text-ink-500">{caption}</p>
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </section>
  )
}

export function StatusDistributionPanel({
  statuses,
  caption,
}: {
  statuses: ReportAnalytics["statuses"]
  caption: string
}) {
  const max = Math.max(1, ...statuses.map((item) => item.count))
  return (
    <ReportPanel title="By status" caption={caption}>
      <ul className="flex flex-col gap-3">
        {statuses.map((item) => (
          <li key={item.status} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-label text-ink-700">{item.status}</span>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-alt">
                <div
                  aria-hidden="true"
                  className={cn("h-full rounded-full", STATUS_DOT_CLASS[item.status])}
                  style={{ width: `${(item.count / max) * 100}%` }}
                />
              </div>
            </div>
            <span className="tabular text-meta text-ink-500">{item.count}</span>
          </li>
        ))}
      </ul>
    </ReportPanel>
  )
}

export function VolumeTrendPanel({
  volume,
  caption,
}: {
  volume: ReportAnalytics["volume"]
  caption: string
}) {
  const max = Math.max(1, ...volume.map((item) => item.count))
  const total = volume.reduce((sum, item) => sum + item.count, 0)
  return (
    <ReportPanel title="Complaint volume" caption={caption}>
      <div
        role="img"
        aria-label={`Complaints filed per day over the last 30 days: ${total} in total, peak ${max} on a single day.`}
        className="flex h-32 items-end gap-0.5 sm:gap-1"
      >
        {volume.map((item) => (
          <div
            key={item.date}
            title={`${item.label}: ${item.count} ${item.count === 1 ? "complaint" : "complaints"}`}
            className="flex h-full min-w-0 flex-1 flex-col justify-end"
          >
            <div
              aria-hidden="true"
              className={cn("w-full rounded-t-sm", item.count > 0 ? "bg-brand-700" : "bg-line")}
              style={{ height: item.count > 0 ? `${Math.max(4, (item.count / max) * 100)}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-meta text-ink-500">
        <span>{volume[0]?.label}</span>
        <span>{volume[Math.floor(volume.length / 2)]?.label}</span>
        <span>{volume[volume.length - 1]?.label}</span>
      </div>
    </ReportPanel>
  )
}

export function CategoryBreakdownPanel({
  categories,
  caption,
}: {
  categories: ReportAnalytics["categories"]
  caption: string
}) {
  const max = Math.max(1, ...categories.map((item) => item.count))
  return (
    <ReportPanel title="By category" caption={caption}>
      {categories.length === 0 ? (
        <p className={NO_DATA}>No complaints match these filters.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {categories.map((item) => (
            <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-label text-ink-700">{item.name}</span>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-alt">
                  <div
                    aria-hidden="true"
                    className="h-full rounded-full bg-brand-700"
                    style={{ width: `${(item.count / max) * 100}%` }}
                  />
                </div>
              </div>
              <span className="tabular text-meta text-ink-500">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </ReportPanel>
  )
}

export function PriorityMixPanel({
  priorities,
  caption,
}: {
  priorities: ReportAnalytics["priorities"]
  caption: string
}) {
  const total = priorities.reduce((sum, item) => sum + item.count, 0)
  const segments = priorities.filter((item) => item.count > 0)
  return (
    <ReportPanel title="Priority mix" caption={caption}>
      {total === 0 ? (
        <p className={NO_DATA}>No complaints match these filters.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={priorities
              .map((item) => `${item.priority}: ${item.count}`)
              .join(", ")}
            className="flex h-6 w-full overflow-hidden rounded-sm"
          >
            {segments.map((item) => (
              <div
                key={item.priority}
                title={`${item.priority}: ${item.count}`}
                className={cn("h-full", PRIORITY_DOT_CLASS[item.priority])}
                style={{ width: `${(item.count / total) * 100}%` }}
              />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {priorities.map((item) => (
              <li key={item.priority} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("size-2 shrink-0 rounded-full", PRIORITY_DOT_CLASS[item.priority])}
                />
                <span className="truncate text-label text-ink-700">{item.priority}</span>
                <span className="tabular ml-auto text-meta text-ink-500">{item.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </ReportPanel>
  )
}

export function ResolutionTimePanel({
  averageResolutionDays,
  resolvedCount,
  caption,
  className,
}: {
  averageResolutionDays: number | null
  resolvedCount: number
  caption: string
  className?: string
}) {
  return (
    <ReportPanel title="Average resolution time" caption={caption} className={className}>
      <p className="tabular text-metric-sm text-ink-900">
        {averageResolutionDays === null ? "—" : `${averageResolutionDays} d`}
      </p>
      <p className="mt-2 text-meta text-ink-500">
        {resolvedCount === 0
          ? "No resolved complaints in this set."
          : `${resolvedCount} ${resolvedCount === 1 ? "complaint" : "complaints"} resolved in this set.`}
      </p>
    </ReportPanel>
  )
}
