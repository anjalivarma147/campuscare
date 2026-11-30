import type { Metadata } from "next"
import { connection } from "next/server"

import { ComplaintForm } from "@/components/complaints/complaint-form"
import { PageHeader } from "@/components/layout/page-header"
import { requireUser } from "@/lib/dal"
import { getActiveCategories } from "@/lib/queries/complaints"

export const metadata: Metadata = { title: "Submit a complaint" }
export const instant = false

export default async function NewComplaintPage() {
  await connection()
  const user = await requireUser()
  const categories = await getActiveCategories()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Submit a complaint"
        description="Give the case a clear title and describe what needs attention."
        breadcrumbs={[
          { label: "Complaints", href: "/complaints" },
          { label: "New complaint" },
        ]}
      />
      <ComplaintForm userId={user.id} categories={categories} />
    </div>
  )
}
