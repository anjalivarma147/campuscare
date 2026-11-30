import * as React from "react"
import { cn } from "cn"

/**
 * Design.md §11 — textarea: min-height 120 px, vertical resize only.
 * The character counter is composed by the form, not by this primitive.
 */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-[120px] w-full resize-y rounded-sm border border-input bg-surface px-3 py-2.5 text-sm text-ink-900 transition-colors placeholder:text-ink-500 hover:border-ink-500 focus-visible:border-brand-700 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-500 aria-invalid:border-danger-500 aria-invalid:ring-3 aria-invalid:ring-danger-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
