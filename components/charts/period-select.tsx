"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { ANALYTICS_PERIODS } from "@/lib/constants"

/**
 * Design.md §26.3 — the dashboard/report period lives in the URL so it is
 * bookmarkable and survives Back. 30 days is the default (§16).
 */
export function PeriodSelect() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const current = Number(searchParams.get("period")) || 30

  function change(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "30") params.delete("period")
    else params.set("period", value)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <label className="flex items-center gap-2 text-label text-ink-700">
      Period
      <select
        aria-label="Analytics period"
        value={current}
        onChange={(event) => change(event.target.value)}
        className="h-9 rounded-sm border border-ink-300 bg-surface px-2 text-label text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {ANALYTICS_PERIODS.map((days) => (
          <option key={days} value={days}>
            Last {days} days
          </option>
        ))}
      </select>
    </label>
  )
}
