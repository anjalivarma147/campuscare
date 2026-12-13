import { Suspense, type ReactNode } from "react"
import { connection } from "next/server"

import { AppShell } from "@/components/layout/app-shell"
import { requireAdmin } from "@/lib/dal"

/**
 * Admin surface. The layout renders the same shell in its denser variant;
 * every page and Server Action still calls requireAdmin() itself, because
 * layouts do not re-render on navigation (Rules.md §5.2).
 */
async function AdminAppShell({ children }: { children: ReactNode }) {
  await connection()
  const admin = await requireAdmin()
  return (
    <AppShell user={admin} variant="admin">
      {children}
    </AppShell>
  )
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <AdminAppShell>{children}</AdminAppShell>
    </Suspense>
  )
}
