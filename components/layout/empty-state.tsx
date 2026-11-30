import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

/**
 * Design.md §20 — every list has a designed empty state: icon in a brand-100
 * circle, h3 title, one sentence of guidance, one primary action.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-16 text-center",
        className
      )}
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-100">
        <Icon aria-hidden="true" className="size-6 text-brand-700" strokeWidth={1.75} />
      </span>
      <h3 className="text-h3 text-ink-900">{title}</h3>
      {description ? (
        <p className="max-w-sm text-body text-ink-500">{description}</p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}
