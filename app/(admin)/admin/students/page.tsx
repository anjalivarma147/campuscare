import type { Metadata } from "next"
import { connection } from "next/server"

import { DeactivateDialog } from "@/components/admin/admin-forms"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState } from "@/components/layout/empty-state"
import { requireAdmin } from "@/lib/dal"
import { formatDate } from "@/lib/format"
import { getStudentComplaintCount, getStudents } from "@/lib/queries/admin"
import { Users } from "lucide-react"

export const metadata: Metadata = { title: "Students" }
export const instant = false

export default async function StudentsPage() {
  await connection()
  await requireAdmin()
  const students = await getStudents()
  const counts = await Promise.all(students.map((s) => getStudentComplaintCount(s.id)))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Students"
        description={`${students.length} registered ${students.length === 1 ? "student" : "students"}.`}
      />
      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
        {students.length === 0 ? (
          <EmptyState icon={Users} title="No students registered yet" />
        ) : (
          <table className="w-full text-body">
            <thead className="bg-surface-alt text-meta text-ink-500">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-medium">Name</th>
                <th scope="col" className="px-4 py-3 text-left font-medium">Roll number</th>
                <th scope="col" className="px-4 py-3 text-left font-medium">Complaints</th>
                <th scope="col" className="px-4 py-3 text-left font-medium">Joined</th>
                <th scope="col" className="px-4 py-3 text-left font-medium">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {students.map((student, index) => (
                <tr key={student.id} className="hover:bg-surface-alt">
                  <td className="px-4 py-3 font-medium text-ink-900">{student.full_name}</td>
                  <td className="px-4 py-3 font-mono text-mono-id text-ink-700">{student.roll_no ?? "—"}</td>
                  <td className="px-4 py-3 tabular text-ink-700">{counts[index]}</td>
                  <td className="px-4 py-3 text-ink-500">{formatDate(student.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className={student.is_active ? "text-success-600" : "text-danger-600"}>
                      {student.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DeactivateDialog
                      studentId={student.id}
                      studentName={student.full_name}
                      complaintCount={counts[index] ?? 0}
                      isActive={student.is_active}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
