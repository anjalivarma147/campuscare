import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import Link from "next/link"
import { Inbox, Plus } from "lucide-react"

import { ComplaintFilters } from "@/components/complaints/complaint-filters"
import { ComplaintsTable } from "@/components/complaints/complaints-table"
import { Pagination } from "@/components/complaints/pagination"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/dal"
import { getActiveCategories, getComplaintsPage } from "@/lib/queries/complaints"

export const metadata: Metadata = { title: "My complaints" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export default async function ComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  const user = await requireUser()
  const params = await searchParams
  const [{ rows, total, page, pageSize }, categories] = await Promise.all([
    getComplaintsPage({
      studentId: user.id,
      filters: {
        search: one(params.q),
        status: one(params.status),
        categoryId: one(params.category),
        priority: one(params.priority),
        page: Number(one(params.page)),
      },
    }),
    getActiveCategories(),
  ])

  const categoryNames = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const hasFilters = Boolean(
    params.q || params.status || params.category || params.priority
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My complaints"
        description={`${total} ${total === 1 ? "complaint" : "complaints"} on record.`}
        actions={
          <Button nativeButton={false} render={<Link href="/complaints/new" />}>
            <Plus aria-hidden="true" className="size-4" />
            New complaint
          </Button>
        }
      />

      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
        <div className="border-b border-line p-4">
          <Suspense fallback={<div className="h-[38px]" />}>
            <ComplaintFilters categories={categories} />
          </Suspense>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={hasFilters ? "No complaints match these filters" : "No complaints yet"}
            description={
              hasFilters
                ? "Try a different search or clear the filters."
                : "Submit your first complaint to follow it from submission to resolution."
            }
            action={
              hasFilters ? undefined : (
                <Button nativeButton={false} render={<Link href="/complaints/new" />}>
                  Submit your first complaint
                </Button>
              )
            }
          />
        ) : (
          <ComplaintsTable rows={rows} categoryNames={categoryNames} />
        )}
        {total > 0 ? (
          <Pagination page={page} total={total} pageSize={pageSize} />
        ) : null}
      </div>
    </div>
  )
}
