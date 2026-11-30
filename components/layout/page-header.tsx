import type { ReactNode } from "react"
import { cn } from "cn"

import { Breadcrumbs, type Crumb } from "@/components/layout/breadcrumbs"

/**
 * Design.md §13/§26 — page title (h1) + optional description, breadcrumb and
 * right-aligned primary action. Every page uses this instead of local headers.
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  breadcrumbs?: Crumb[]
  className?: string
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-h1 text-ink-900">{title}</h1>
          {description ? (
            <p className="text-body text-ink-500">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </header>
  )
}
