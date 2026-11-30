import { Suspense, type ReactNode } from "react"
import { connection } from "next/server"

import { AppShell } from "@/components/layout/app-shell"
import { requireAdmin } from "@/lib/dal"

/** Students are redirected to /dashboard here — server side, not in the UI. */
async function AdminShell({ children }: { children: ReactNode }) {
  await connection()
  const user = await requireAdmin()
  return (
    <AppShell user={user} role="admin">
      {children}
    </AppShell>
  )
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  )
}
