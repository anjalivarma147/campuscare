import { StatStripSkeleton, TableSkeleton } from "@/components/layout/skeletons"
import { Skeleton } from "@/components/ui/skeleton"

/** Design.md §19 — loading layout mirrors the live dashboard's final shape. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      <StatStripSkeleton />
      <div className="grid gap-6 xl:grid-cols-3">
        <TableSkeleton rows={3} columns={4} className="xl:col-span-2" />
        <TableSkeleton rows={3} columns={2} />
      </div>
    </div>
  )
}
