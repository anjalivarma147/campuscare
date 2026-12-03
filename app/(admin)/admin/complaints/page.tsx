import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { Inbox } from "lucide-react"

import { ComplaintFilters } from "@/components/complaints/complaint-filters"
import { ComplaintsTable } from "@/components/complaints/complaints-table"
import { Pagination } from "@/components/complaints/pagination"
import { CsvExportButton } from "@/components/admin/csv-export-button"
import { EmptyState } from "@/components/layout/empty-state"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getActiveCategories, getComplaintsPage } from "@/lib/queries/complaints"
import {
  findStudentIdsByName,
  getAllCategories,
  getExportRows,
  getStudentNames,
  getStudentOptions,
} from "@/lib/queries/admin"

export const metadata: Metadata = { title: "All complaints" }
export const instant = false

type SearchParams = { [key: string]: string | string[] | undefined }
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await connection()
  await requireAdmin()
  const params = await searchParams
  const search = one(params.q)

  const filters = {
    search,
    status: one(params.status),
    categoryId: one(params.category),
    priority: one(params.priority),
    studentId: one(params.student),
    dateFrom: one(params.from),
    dateTo: one(params.to),
    page: Number(one(params.page)),
  }

  const studentNamesPromise = getStudentNames()
  const [studentIds, categories, students, studentNames] = await Promise.all([
    findStudentIdsByName(search ?? ""),
    getActiveCategories(),
    getStudentOptions(),
    studentNamesPromise,
  ])

  // Admin search also matches student name; RLS grants admins visibility.
  const queryFilters = { ...filters, studentIds }
  const [pageResult, exportRows, allCategories] = await Promise.all([
    getComplaintsPage({ filters: queryFilters }),
    getExportRows(queryFilters),
    getAllCategories(),
  ])
  const categoryNames = Object.fromEntries(allCategories.map((c) => [c.id, c.name]))
  const hasFilters = Boolean(
    params.q || params.status || params.category || params.priority ||
      params.student || params.from || params.to
  )
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="All complaints"
        description={`${pageResult.total} ${pageResult.total === 1 ? "complaint" : "complaints"} in the system.`}
        actions={
          <CsvExportButton
            rows={exportRows}
            count={exportRows.length}
            filename={`campuscare-complaints-${today}.csv`}
          />
        }
      />

      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
        <div className="border-b border-line p-4">
          <Suspense fallback={<div className="h-[38px]" />}>
            <ComplaintFilters categories={categories} students={students} showDate />
          </Suspense>
        </div>
        {pageResult.rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={hasFilters ? "No complaints match these filters" : "No complaints in the system"}
            description={
              hasFilters
                ? "Try a different search or clear the filters."
                : "Complaints submitted by students will appear here."
            }
          />
        ) : (
          <ComplaintsTable
            rows={pageResult.rows}
            categoryNames={categoryNames}
            studentNames={studentNames}
            showStudent
            basePath="/admin/complaints"
          />
        )}
        {pageResult.total > 0 ? (
          <Pagination
            page={pageResult.page}
            total={pageResult.total}
            pageSize={pageResult.pageSize}
          />
        ) : null}
      </div>
    </div>
  )
}
