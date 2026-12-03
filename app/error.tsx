"use client"

import { useEffect } from "react"

import { ErrorState } from "@/components/layout/error-state"

/**
 * Wave 4.4 — every route needs a boundary that hides raw errors. Only the
 * server-generated digest is shown/logged; messages and stack traces never
 * reach the UI (Design.md §21, Rules.md §15).
 */
export default function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error("[route error]", error.digest ?? "unknown")
  }, [error.digest])

  return (
    <ErrorState
      onRetry={retry}
      reference={error.digest?.slice(0, 8) ?? "unknown"}
    />
  )
}
