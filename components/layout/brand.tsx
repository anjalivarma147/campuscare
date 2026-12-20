import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { cn } from "cn"

/**
 * Brand lockup. Default is the large header/auth size (42 px badge + 32 px
 * wordmark); `compact` fits the 216–240 px app sidebar without clipping.
 */
export function Brand({
  href = "/",
  className,
  invert = false,
  compact = false,
}: {
  href?: string
  className?: string
  invert?: boolean
  compact?: boolean
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-sm tracking-[-0.02em]",
        compact ? "gap-2 text-h3" : "gap-2.5 text-[32px] leading-none",
        invert ? "text-surface" : "text-ink-900",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center bg-brand-700",
          compact ? "size-7 rounded-[6px]" : "size-[42px] rounded-[10px]"
        )}
      >
        <ShieldCheck
          className={compact ? "size-[18px] text-surface" : "size-6 text-surface"}
          strokeWidth={2}
        />
      </span>
      CampusCare
    </Link>
  )
}
