import type { ReactNode } from "react"

/**
 * Design.md §16 — every chart sits in the same panel chrome as a table, with
 * a one-line caption naming the exact period. No separate visual language.
 */
export function ChartPanel({
  title,
  caption,
  children,
}: {
  title: string
  caption?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-xs">
      <h2 className="text-h3 text-ink-900">{title}</h2>
      {caption ? <p className="mt-1 text-meta text-ink-500">{caption}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Recharts SVG styling uses the same tokens as the rest of the UI. */
export const AXIS_TICK = { fill: "var(--ink-500)", fontSize: 12 } as const

export const TOOLTIP_STYLE = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 6,
  boxShadow: "var(--shadow-sm)",
  color: "var(--ink-700)",
  fontSize: 12,
} as const

export function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className="h-[240px] animate-pulse rounded-sm bg-surface-alt"
    />
  )
}

export function ChartEmpty({ label = "No data for this period" }: { label?: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center text-body text-ink-500">
      {label}
    </div>
  )
}
