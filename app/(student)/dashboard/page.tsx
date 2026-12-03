import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { Inbox } from "lucide-react"

import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/dal"

export const metadata: Metadata = { title: "Dashboard" }
export const instant = false

/** Wave 2 shell target â€” Wave 3 replaces the empty state with live queries. */
export default async function DashboardPage() {
  await connection()
  const user = await requireUser()
  const firstName = user.fullName.split(" ")[0]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Your complaints, all in one place."
        actions={
          <Button nativeButton={false} render={<Link href="/complaints/new" />}>
            Submit complaint
          </Button>
        }
      />
      <div className="rounded-md border border-line bg-surface shadow-xs">
        <EmptyState
          icon={Inbox}
          title="No complaints yet"
          description="Submit your first complaint to follow it from submission to resolution."
          action={
            <Button nativeButton={false} render={<Link href="/complaints/new" />}>
              Submit your first complaint
            </Button>
          }
        />
      </div>
    </div>
  )
}
