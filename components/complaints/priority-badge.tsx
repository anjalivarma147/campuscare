import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import {
  PRIORITY_BADGE_CLASS,
  PRIORITY_DOT_CLASS,
  type ComplaintPriority,
} from "@/lib/constants"

/**
 * Design.md §3.3 — priority is a dot + label. Critical pulses exactly once on
 * render (see `.pulse-once` in globals.css).
 */
export function PriorityBadge({
  priority,
  className,
}: {
  priority: ComplaintPriority
  className?: string
}) {
  return (
    <Badge className={cn(PRIORITY_BADGE_CLASS[priority], className)}>
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          PRIORITY_DOT_CLASS[priority],
          priority === "Critical" && "pulse-once"
        )}
      />
      {priority}
    </Badge>
  )
}
