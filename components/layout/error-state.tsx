import type { ReactNode } from "react"
import { CircleAlert } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"

/**
 * Design.md §21 — page-level error: centered, h2 "This page couldn't load",
 * one plain sentence, Try again, error reference in meta. Copy rules: state
 * what happened, then the next step — no apologies, no jargon, no stack traces.
 */
export function ErrorState({
  title = "This page couldn't load",
  description = "Something went wrong while loading this page. Try again, or go back.",
  reference,
  onRetry,
  className,
}: {
  title?: string
  description?: string
  reference?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-16 text-center",
        className
      )}
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-danger-50">
        <CircleAlert aria-hidden="true" className="size-6 text-danger-600" strokeWidth={1.75} />
      </span>
      <h2 className="text-h2 text-ink-900">{title}</h2>
      <p className="max-w-sm text-body text-ink-500">{description}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-1" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
      {reference ? <p className="text-meta text-ink-500">Reference: {reference}</p> : null}
    </div>
  )
}

/**
 * Design.md §21 — form-level banner, above the form: --danger-50, CircleAlert,
 * one sentence. Field errors stay inline next to their input.
 */
export function ErrorBanner({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-sm bg-danger-50 px-3 py-2.5 text-body text-danger-600",
        className
      )}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  )
}
