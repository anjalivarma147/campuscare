import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { STATUS_BADGE_CLASS, type ComplaintStatus } from "@/lib/constants"

/**
 * Design.md §3.2 — one hue per lifecycle status, always with a text label
 * (color is never the only carrier of meaning, §24.3).
 */
export function StatusBadge({
  status,
  className,
}: {
  status: ComplaintStatus
  className?: string
}) {
  return (
    <Badge
      className={cn("rounded-full", STATUS_BADGE_CLASS[status], className)}
    >
      {status}
    </Badge>
  )
}
