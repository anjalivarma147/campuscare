import { Suspense, type ReactNode } from "react"
import { connection } from "next/server"

import { AppShell } from "@/components/layout/app-shell"
import { requireUser } from "@/lib/dal"

/** The session read is nested in Suspense so the static shell can prerender. */
async function StudentShell({ children }: { children: ReactNode }) {
  // Supabase's session refresh reads Date.now(); opt this boundary out of
  // prerendering rather than letting the static shell evaluate it.
  await connection()
  const user = await requireUser()
  return (
    <AppShell user={user} role="student">
      {children}
    </AppShell>
  )
}

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  )
}
