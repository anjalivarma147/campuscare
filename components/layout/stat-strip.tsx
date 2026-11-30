import { TrendingDown, TrendingUp } from "lucide-react"
import { cn } from "cn"

export type StatDelta = {
  direction: "up" | "down"
  text: string
}

export type Stat = {
  label: string
  value: string | number
  hint?: string
  delta?: StatDelta
}

/**
 * Design.md §14 — one full-width panel split by 1 px rules, not floating
 * cards. The first metric is the hero (38 px); the rest use metric-sm.
 * Stacks vertically below md.
 */
export function StatStrip({
  items,
  className,
}: {
  items: Stat[]
  className?: string
}) {
  if (items.length === 0) return null

  const columns =
    items.length === 2
      ? "md:grid-cols-2"
      : items.length === 3
        ? "md:grid-cols-3"
        : "md:grid-cols-4"

  return (
    <section
      aria-label="Key figures"
      className={cn(
        "grid grid-cols-1 divide-y divide-line rounded-md border border-line bg-surface shadow-xs md:divide-x md:divide-y-0",
        columns,
        className
      )}
    >
      {items.map((item, index) => (
        <StatItem key={item.label} stat={item} hero={index === 0} />
      ))}
    </section>
  )
}

function StatItem({ stat, hero }: { stat: Stat; hero: boolean }) {
  return (
    <div className="flex flex-col gap-2 px-5 py-4 md:px-6">
      <p className="text-meta text-ink-500">{stat.label}</p>
      <p
        className={cn(
          "tabular text-ink-900",
          hero ? "text-metric" : "text-metric-sm"
        )}
      >
        {stat.value}
      </p>
      <div className="flex items-center gap-1.5 text-meta">
        {stat.delta ? (
          <>
            {stat.delta.direction === "up" ? (
              <TrendingUp
                aria-hidden="true"
                className="size-3.5 text-success-600"
              />
            ) : (
              <TrendingDown
                aria-hidden="true"
                className="size-3.5 text-danger-600"
              />
            )}
            <span
              className={
                stat.delta.direction === "up"
                  ? "text-success-600"
                  : "text-danger-600"
              }
            >
              {stat.delta.text}
            </span>
          </>
        ) : null}
        {stat.hint ? <span className="text-ink-500">{stat.hint}</span> : null}
      </div>
    </div>
  )
}
