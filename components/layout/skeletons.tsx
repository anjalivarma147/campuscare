import { cn } from "cn"

import { Skeleton } from "@/components/ui/skeleton"

/**
 * Design.md §19 — skeletons preserve the final layout: stat strip = grey
 * blocks, table = 6 rows at real column widths, form = field blocks.
 * These are structural placeholders only; no spinners on list surfaces.
 */

const CELL_WIDTHS = ["w-24", "w-40", "w-24", "w-20", "w-24", "w-20"] as const

export function TableSkeleton({
  rows = 6,
  columns = 5,
  className,
}: {
  rows?: number
  columns?: number
  className?: string
}) {
  return (
    <div
      role="status"
      aria-label="Loading complaints"
      aria-busy="true"
      className={cn(
        "overflow-hidden rounded-md border border-line bg-surface",
        className
      )}
    >
      <div className="flex items-center gap-4 border-b border-line bg-surface-alt px-4 py-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className={cn("h-3", CELL_WIDTHS[index % CELL_WIDTHS.length])} />
        ))}
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex h-[52px] items-center gap-4 px-4">
            {Array.from({ length: columns }).map((_, column) => (
              <Skeleton
                key={column}
                className={cn("h-4", CELL_WIDTHS[column % CELL_WIDTHS.length])}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export function StatStripSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        "grid grid-cols-1 divide-y divide-line rounded-md border border-line bg-surface shadow-xs md:grid-cols-3 md:divide-x md:divide-y-0",
        className
      )}
    >
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-3 px-5 py-4 md:px-6">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
      <span className="sr-only">Loading figures…</span>
    </div>
  )
}

export function FormSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn("flex flex-col gap-5", className)}
    >
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-[38px] w-full" />
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-[120px] w-full" />
      </div>
      <span className="sr-only">Loading form…</span>
    </div>
  )
}

export function ListSkeleton({
  rows = 3,
  className,
}: {
  rows?: number
  className?: string
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn("flex flex-col gap-4", className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-start gap-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}
