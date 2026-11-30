"use client"

import { useState } from "react"

/**
 * Client-only mount marker for relative timestamps. Rendering the absolute
 * date until hydration avoids both hydration mismatches and prerender errors
 * from Date.now() in Cache Components.
 */
export function useMounted() {
  const [mounted, setMounted] = useState(false)
  if (typeof window !== "undefined" && !mounted) {
    // Defer the flip so React never sees a synchronous setState in an effect.
    queueMicrotask(() => setMounted(true))
  }
  return mounted
}
