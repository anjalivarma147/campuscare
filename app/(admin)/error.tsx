"use client"

import { useEffect } from "react"

import { ErrorState } from "@/components/layout/error-state"

/** Admin surface boundary — same design system as the student error page. */
export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error("[admin route error]", error.digest ?? "unknown")
  }, [error.digest])

  return (
    <ErrorState
      description="Complaints couldn't be loaded right now. Try again, or go back."
      onRetry={retry}
      reference={error.digest?.slice(0, 8) ?? "unknown"}
    />
  )
}
