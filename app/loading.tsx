import { StatStripSkeleton, TableSkeleton } from "@/components/layout/skeletons"

/** Design.md §19 — first load shows the final layout as skeletons, not a spinner. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-6 px-4 py-6 md:px-6">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-56 animate-pulse rounded-sm bg-surface-alt" />
        <div className="h-3 w-80 animate-pulse rounded-sm bg-surface-alt" />
      </div>
      <StatStripSkeleton />
      <TableSkeleton />
    </div>
  )
}
