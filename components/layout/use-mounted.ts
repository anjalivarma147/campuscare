"use client"

import { useSyncExternalStore } from "react"

/**
 * Client-only mount marker for relative timestamps. `useSyncExternalStore`
 * is the React-supported way to give server and client different snapshots:
 * no setState during render, no setState in an effect, and no hydration
 * mismatch (Rules.md §4.6).
 */
const subscribe = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export function useMounted() {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot)
}
