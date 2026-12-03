"use client"

import { useEffect } from "react"

import { ErrorState } from "@/components/layout/error-state"

/** Student surface boundary — same shape as the root, cleaner context copy. */
export default function StudentError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error("[student route error]", error.digest ?? "unknown")
  }, [error.digest])

  return (
    <ErrorState
      description="Your complaints couldn't be loaded right now. Try again, or go back."
      onRetry={retry}
      reference={error.digest?.slice(0, 8) ?? "unknown"}
    />
  )
}
