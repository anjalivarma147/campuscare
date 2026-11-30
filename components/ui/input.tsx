import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

/**
 * Design.md §11 — rest 38 px, 1 px --ink-300, --r-sm, 12 px padding,
 * --surface background; hover --ink-500; error #F04438 + --danger-50 ring.
 * Auth forms pass `h-11` (44 px) from the page.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-[38px] w-full min-w-0 rounded-sm border border-input bg-surface px-3 py-2 text-sm text-ink-900 transition-colors placeholder:text-ink-500 hover:border-ink-500 focus-visible:border-brand-700 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-500 aria-invalid:border-danger-500 aria-invalid:ring-3 aria-invalid:ring-danger-50 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
