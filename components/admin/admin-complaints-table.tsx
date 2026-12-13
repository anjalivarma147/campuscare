import Link from "next/link"
import { Inbox } from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { EmptyState } from "@/components/layout/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate, formatDateTime } from "@/lib/format"
import type { AdminComplaintRow } from "@/lib/queries/admin"

/**
 * Admin list — the shared design system with one extra column (the filing
 * student). Links always point into the admin case file, never the student one.
 */
export function AdminComplaintsTable({ rows }: { rows: AdminComplaintRow[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="No complaints match these filters"
        description="Try a different search or clear the filters."
      />
    )
  }

  return (
    <>
      <div className="hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Filed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    href={`/admin/complaints/${row.id}`}
                    className="rounded-sm font-mono text-mono-id text-brand-700 hover:underline"
                  >
                    {row.complaint_no}
                  </Link>
                </TableCell>
                <TableCell className="max-w-[240px]">
                  <Link
                    href={`/admin/complaints/${row.id}`}
                    className="block truncate rounded-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {row.title}
                  </Link>
                </TableCell>
                <TableCell className="text-ink-700">{row.studentName}</TableCell>
                <TableCell className="text-ink-700">{row.categoryName}</TableCell>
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

      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-md border border-line bg-surface p-4 shadow-xs">
            <Link href={`/admin/complaints/${row.id}`} className="rounded-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-mono-id text-ink-500">{row.complaint_no}</span>
                <StatusBadge status={row.status} className="ml-auto" />
              </div>
              <p className="mt-2 text-body font-medium text-ink-900">{row.title}</p>
              <p className="mt-1 text-meta text-ink-500">
                {row.studentName} · {row.categoryName}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <PriorityBadge priority={row.priority} />
                <time dateTime={row.created_at} className="text-meta text-ink-500">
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
