import Link from "next/link"
import { cn } from "cn"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { EmptyState } from "@/components/layout/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate, formatDateTime } from "@/lib/format"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]

export function ComplaintsTable({
  rows,
  categoryNames,
  studentNames,
  basePath = "/complaints",
  emptyTitle = "No complaints match these filters",
  emptyDescription = "Try a different search or clear the filters.",
  showStudent = false,
}: {
  rows: ComplaintRow[]
  categoryNames: Record<string, string>
  studentNames?: Record<string, string>
  basePath?: string
  emptyTitle?: string
  emptyDescription?: string
  showStudent?: boolean
}) {
  if (rows.length === 0) {
    return <EmptyState icon={InboxIcon} title={emptyTitle} description={emptyDescription} />
  }

  return (
    <>
      {/* Desktop: one panel, 52 px rows, hairline dividers (Design.md §15). */}
      <div className="hidden overflow-hidden rounded-md border border-line bg-surface shadow-xs md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Title</TableHead>
              {showStudent ? <TableHead>Student</TableHead> : null}
              <TableHead>Category</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Filed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} className="cursor-pointer">
                <TableCell>
                  <Link
                    href={`${basePath}/${row.id}`}
                    className="rounded-sm font-mono text-mono-id text-ink-700 hover:text-brand-700"
                  >
                    {row.complaint_no}
                  </Link>
                </TableCell>
                <TableCell className="max-w-[260px]">
                  <Link
                    href={`${basePath}/${row.id}`}
                    className="block truncate rounded-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {row.title}
                  </Link>
                </TableCell>
                {showStudent ? (
                  <TableCell className="text-ink-700">
                    {studentNames?.[row.student_id] ?? "Student"}
                  </TableCell>
                ) : null}
                <TableCell className="text-ink-700">
                  {categoryNames[row.category_id] ?? "—"}
                </TableCell>
                <TableCell><PriorityBadge priority={row.priority} /></TableCell>
                <TableCell><StatusBadge status={row.status} /></TableCell>
                <TableCell>
                  <time dateTime={row.created_at} title={formatDateTime(row.created_at)} className="text-ink-500">
                    {formatDate(row.created_at)}
                  </time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile: each row becomes a stacked card (< 768 px). */}
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-md border border-line bg-surface p-4 shadow-xs">
            <Link href={`${basePath}/${row.id}`} className="rounded-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-mono-id text-ink-500">{row.complaint_no}</span>
                <StatusBadge status={row.status} className="ml-auto" />
              </div>
              <p className={cn("mt-2 text-body font-medium text-ink-900")}>{row.title}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-meta text-ink-500">
                <span>{categoryNames[row.category_id] ?? "—"}</span>
                <span className="flex justify-end"><PriorityBadge priority={row.priority} /></span>
                {showStudent ? <span>{studentNames?.[row.student_id] ?? "Student"}</span> : null}
                <time dateTime={row.created_at} className={cn(!showStudent && "justify-self-end")}>
                  {formatDate(row.created_at)}
                </time>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

// Local import kept at the bottom to avoid a circular layout import.
import { Inbox as InboxIcon } from "lucide-react"
