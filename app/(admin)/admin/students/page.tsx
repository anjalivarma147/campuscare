import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { AdminStudentsTable } from "@/components/admin/admin-students-table"
import { Pagination } from "@/components/complaints/pagination"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getAdminStudentsPage } from "@/lib/queries/admin-management"

export const metadata: Metadata = { title: "Students" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** PRD FR-13 — every student account with counts, joined date and status. */
export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const active = one(params.active)
  const { rows, total, page, pageSize } = await getAdminStudentsPage({
    filters: {
      q: one(params.q),
      active: active === "active" || active === "inactive" ? active : "all",
      page: Number(one(params.page)),
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Students"
        description={`${total} ${total === 1 ? "student" : "students"} registered.`}
      />
      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
        <div className="p-4">
          <Suspense fallback={<div className="h-[38px]" />}>
            <AdminStudentsTable rows={rows} />
          </Suspense>
        </div>
        {total > 0 ? (
          <Pagination page={page} total={total} pageSize={pageSize} />
        ) : null}
      </div>
    </div>
  )
}
