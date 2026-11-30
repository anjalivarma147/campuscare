import type { Metadata } from "next"
import { connection } from "next/server"

import { PageHeader } from "@/components/layout/page-header"
import { SettingsForms } from "@/components/settings/settings-forms"
import { requireUser } from "@/lib/dal"

export const metadata: Metadata = { title: "Settings" }
export const instant = false

export default async function SettingsPage() {
  await connection()
  const user = await requireUser()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Manage your account details." />
      <SettingsForms fullName={user.fullName} email={user.email} />
    </div>
  )
}
