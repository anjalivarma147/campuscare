"use client"

import dynamic from "next/dynamic"

/**
 * Sonner reads `Date.now()` during module evaluation, which Cache Components
 * rejects while prerendering. Toast UI is interactive only, so load it on the
 * client and keep it out of the server-rendered shell.
 */
const Toaster = dynamic(
  () => import("@/components/ui/sonner").then((module) => module.Toaster),
  { ssr: false }
)

export function AppToaster() {
  return <Toaster theme="light" position="bottom-right" />
}
