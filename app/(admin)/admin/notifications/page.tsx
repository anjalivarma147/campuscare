import type { Metadata } from "next"
import { connection } from "next/server"

import { NotificationsList } from "@/components/notifications/notifications-list"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getNotifications } from "@/lib/queries/notifications"

export const metadata: Metadata = { title: "Admin notifications" }
export const instant = false

/** New complaints and student reopens arrive here as well as in the bell. */
export default async function AdminNotificationsPage() {
  await connection()
  const admin = await requireAdmin()
  const notifications = await getNotifications(admin.id, 50)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="New complaints and reopens across the college."
      />
      <NotificationsList items={notifications} basePath="/admin/complaints" />
    </div>
  )
}
