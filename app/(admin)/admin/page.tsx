import type { Metadata } from "next"
import { connection } from "next/server"
import { Inbox } from "lucide-react"

import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"

export const metadata: Metadata = { title: "Admin dashboard" }
export const instant = false

/** Wave 2 shell target — Wave 3 adds the stat strip, charts and queue. */
export default async function AdminDashboardPage() {
  await connection()
  await requireAdmin()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Every complaint filed by students, in one workspace."
      />
      <div className="rounded-md border border-line bg-surface shadow-xs">
        <EmptyState
          icon={Inbox}
          title="No complaints in the system"
          description="Complaints submitted by students will appear here for triage."
        />
      </div>
    </div>
  )
}
