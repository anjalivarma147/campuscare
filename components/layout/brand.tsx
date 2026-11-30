import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { cn } from "cn"

/** Design.md §1 — 20 px teal badge + white ShieldCheck + Geist 600 wordmark. */
export function Brand({
  href = "/",
  className,
  invert = false,
}: {
  href?: string
  className?: string
  invert?: boolean
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-sm text-h3 tracking-[-0.02em]",
        invert ? "text-surface" : "text-ink-900",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-5 items-center justify-center rounded-[5px] bg-brand-700"
      >
        <ShieldCheck className="size-3.5 text-surface" strokeWidth={2} />
      </span>
      CampusCare
    </Link>
  )
}
