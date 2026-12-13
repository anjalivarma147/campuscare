import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { AdminComplaintFilters } from "@/components/admin/admin-complaint-filters"
import { AdminComplaintsTable } from "@/components/admin/admin-complaints-table"
import { Pagination } from "@/components/complaints/pagination"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getActiveCategories } from "@/lib/queries/complaints"
import { getAdminComplaintsPage } from "@/lib/queries/admin"

export const metadata: Metadata = { title: "All complaints" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** Every complaint across all students, with URL-synced search and filters. */
export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const [{ rows, total, page, pageSize }, categories] = await Promise.all([
    getAdminComplaintsPage({
      filters: {
        search: one(params.q),
        student: one(params.student),
        status: one(params.status),
        categoryId: one(params.category),
        priority: one(params.priority),
        page: Number(one(params.page)),
      },
    }),
    getActiveCategories(),
  ])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="All complaints"
        description={`${total} ${total === 1 ? "complaint" : "complaints"} across the college.`}
      />

      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
        <div className="border-b border-line p-4">
          <Suspense fallback={<div className="h-[38px]" />}>
            <AdminComplaintFilters categories={categories} />
          </Suspense>
        </div>
        <div className="p-4">
          <AdminComplaintsTable rows={rows} />
        </div>
        {total > 0 ? (
          <Pagination page={page} total={total} pageSize={pageSize} />
        ) : null}
      </div>
    </div>
  )
}
