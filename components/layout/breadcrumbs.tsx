import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "cn"

export type Crumb = {
  label: string
  href?: string
  /** Complaint IDs render in Geist Mono (Design.md §13). */
  mono?: boolean
}

/** Design.md §13 — "Complaints / CC-2026-004281". */
export function Breadcrumbs({
  items,
  className,
}: {
  items: Crumb[]
  className?: string
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-meta", className)}>
      <ol className="flex flex-wrap items-center gap-1 text-ink-500">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1">
              {index > 0 ? (
                <ChevronRight aria-hidden="true" className="size-3.5 text-ink-300" />
              ) : null}
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="rounded-sm hover:text-ink-700"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn(item.mono && "font-mono text-mono-id", isLast && "text-ink-700")}
                >
                  {item.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
