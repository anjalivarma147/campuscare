import type { Metadata } from "next"
import { connection } from "next/server"

import { NotificationsList } from "@/components/notifications/notifications-list"
import { PageHeader } from "@/components/layout/page-header"
import { requireUser } from "@/lib/dal"
import { getNotifications } from "@/lib/queries/notifications"

export const metadata: Metadata = { title: "Notifications" }
export const instant = false

export default async function NotificationsPage() {
  await connection()
  const user = await requireUser()
  const notifications = await getNotifications(user.id, 50)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="Status changes and replies on your complaints."
      />
      <NotificationsList items={notifications} />
    </div>
  )
}
