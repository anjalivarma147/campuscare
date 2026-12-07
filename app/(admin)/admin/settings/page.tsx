import type { Metadata } from "next"
import { connection } from "next/server"

import { PageHeader } from "@/components/layout/page-header"
import { SettingsForms } from "@/components/settings/settings-forms"
import { getAvatarUrl, requireAdmin } from "@/lib/dal"

export const metadata: Metadata = { title: "Admin settings" }
export const instant = false

export default async function AdminSettingsPage() {
  await connection()
  const user = await requireAdmin()
  const avatarUrl = await getAvatarUrl(user.avatarPath)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Manage your administrator account." />
      <SettingsForms
        fullName={user.fullName}
        email={user.email}
        department={user.department}
        rollNo={user.rollNo}
        avatarUrl={avatarUrl}
      />
    </div>
  )
}
