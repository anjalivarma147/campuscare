"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search, Users } from "lucide-react"

import { PriorityBadge } from "@/components/complaints/priority-badge"
import { StatusBadge } from "@/components/complaints/status-badge"
import { EmptyState } from "@/components/layout/empty-state"
import { ErrorBanner } from "@/components/layout/error-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toggleStudentActiveAction } from "@/lib/actions/admin-management"
import { formatDate, formatDateTime } from "@/lib/format"
import type { AdminStudentRow } from "@/lib/queries/admin-management"
import {
  INITIAL_MANAGEMENT_STATE,
  type AdminManagementActionState,
} from "@/lib/validators/admin-management"

/**
 * PRD FR-13 / Design.md §26 — account administration. Search and the
 * active/inactive filter are URL-synced; the profile panel is read-only and
 * shows only complaints this admin is already allowed to see.
 */
export function AdminStudentsTable({ rows }: { rows: AdminStudentRow[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [search, setSearch] = useState(params.get("q") ?? "")
  const rawActive = params.get("active")
  const active =
    rawActive === "active" || rawActive === "inactive" ? rawActive : "all"

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString())
    if (value && value !== "all") next.set(key, value)
    else next.delete(key)
    next.delete("page")
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== (params.get("q") ?? "")) update("q", search.trim())
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const hasFilters = Boolean(params.get("q")) || active !== "all"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search aria-hidden="true" className="absolute top-2.5 left-2.5 size-4 text-ink-500" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or roll number"
            aria-label="Search students"
            className="pl-8"
          />
        </div>
        <Select
          key={`active-${active}`}
          defaultValue={active}
          onValueChange={(value) => update("active", String(value ?? "all"))}
        >
          <SelectTrigger aria-label="Filter by active status" className="w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All students</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.replace(pathname, { scroll: false })}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students match these filters"
          description="Try a different search or clear the filters."
          action={
            hasFilters ? (
              <Button variant="outline" onClick={() => router.replace(pathname, { scroll: false })}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-meta text-ink-500">
            Email addresses are managed in Supabase Auth and are not stored on student profiles.
          </p>
          <div className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Roll no</TableHead>
                  <TableHead>Complaints</TableHead>
                  <TableHead>Open</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((student) => (
                  <StudentRow key={student.id} student={student} />
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="flex flex-col gap-2 md:hidden">
            {rows.map((student) => (
              <li key={student.id} className="rounded-md border border-line bg-surface p-4 shadow-xs">
                <StudentControls student={student} layout="full" triggerId={`profile-mobile-${student.id}`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** One desktop row: cells plus the two row-level controls. */
function StudentRow({ student }: { student: AdminStudentRow }) {
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium text-ink-900">{student.fullName}</p>
        <p className="text-meta text-ink-500">{student.email ?? "—"}</p>
      </TableCell>
      <TableCell className="text-ink-700">{student.rollNo ?? "—"}</TableCell>
      <TableCell>
        <button
          type="button"
          onClick={() => document.getElementById(`profile-desktop-${student.id}`)?.click()}
          className="rounded-sm font-medium text-brand-700 hover:underline"
          aria-label={`View ${student.complaintCount} complaints filed by ${student.fullName}`}
        >
          {student.complaintCount}
        </button>
      </TableCell>
      <TableCell className="text-ink-700">{student.openCount}</TableCell>
      <TableCell>
        <time dateTime={student.joinedAt} title={formatDateTime(student.joinedAt)} className="text-ink-500">
          {formatDate(student.joinedAt)}
        </time>
      </TableCell>
      <TableCell><StatusBadgeLabel isActive={student.isActive} /></TableCell>
      <TableCell>
        <StudentControls student={student} layout="compact" triggerId={`profile-desktop-${student.id}`} />
      </TableCell>
    </TableRow>
  )
}

function StatusBadgeLabel({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "secondary"}>
      {isActive ? "Active" : "Inactive"}
    </Badge>
  )
}

/** Mobile and desktop share the same actions to keep behavior identical. */
function StudentControls({
  student,
  layout = "full",
  triggerId,
}: {
  student: AdminStudentRow
  layout?: "full" | "compact"
  triggerId: string
}) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    toggleStudentActiveAction,
    INITIAL_MANAGEMENT_STATE
  )
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const handled = useRef(false)

  useEffect(() => {
    if (pending) handled.current = false
  }, [pending])

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setConfirmOpen(false)
    void import("sonner").then(({ toast }) =>
      toast.success(student.isActive ? "Student deactivated" : "Student reactivated")
    )
    router.refresh()
  }, [state.success, router, student.isActive])

  if (layout === "full") {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body font-medium text-ink-900">{student.fullName}</p>
          <StatusBadgeLabel isActive={student.isActive} />
        </div>
        <p className="text-meta text-ink-500">{student.email ?? "—"}</p>
        <p className="text-meta text-ink-500">
          {student.rollNo ?? "No roll number"} · Joined {formatDate(student.joinedAt)}
        </p>
        <p className="text-meta text-ink-500">
          {student.complaintCount} {student.complaintCount === 1 ? "complaint" : "complaints"} · {student.openCount} open
        </p>
        <StudentDialogs
          student={student}
          triggerId={triggerId}
          confirmOpen={confirmOpen}
          setConfirmOpen={setConfirmOpen}
          profileOpen={profileOpen}
          setProfileOpen={setProfileOpen}
          state={state}
          action={action}
          pending={pending}
        />
      </div>
    )
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <StudentDialogs
        student={student}
        triggerId={triggerId}
        confirmOpen={confirmOpen}
        setConfirmOpen={setConfirmOpen}
        profileOpen={profileOpen}
        setProfileOpen={setProfileOpen}
        state={state}
        action={action}
        pending={pending}
      />
    </div>
  )
}

type StudentDialogsProps = {
  student: AdminStudentRow
  triggerId: string
  confirmOpen: boolean
  setConfirmOpen: (open: boolean) => void
  profileOpen: boolean
  setProfileOpen: (open: boolean) => void
  state: AdminManagementActionState
  action: (formData: FormData) => void
  pending: boolean
}

function StudentDialogs({
  student,
  triggerId,
  confirmOpen,
  setConfirmOpen,
  profileOpen,
  setProfileOpen,
  state,
  action,
  pending,
}: StudentDialogsProps) {
  return (
    <div className="flex items-center gap-1">
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogTrigger
          render={<Button variant="ghost" size="sm" id={triggerId} />}
        >
          View profile
        </DialogTrigger>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{student.fullName}</DialogTitle>
            <DialogDescription>
              {student.rollNo ?? "No roll number"}
              {student.department ? ` · ${student.department}` : ""} · Joined {formatDate(student.joinedAt)}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <StatusBadgeLabel isActive={student.isActive} />
            <span className="text-meta text-ink-500">
              {student.complaintCount} {student.complaintCount === 1 ? "complaint" : "complaints"} · {student.openCount} open
            </span>
          </div>
          {student.complaints.length === 0 ? (
            <p className="text-body text-ink-500">This student has not filed any complaints.</p>
          ) : (
            <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
              {student.complaints.map((complaint) => (
                <li key={complaint.id} className="rounded-sm border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-mono-id text-ink-500">{complaint.complaint_no}</span>
                    <StatusBadge status={complaint.status} className="ml-auto" />
                  </div>
                  <p className="mt-1 text-body font-medium text-ink-900">{complaint.title}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <PriorityBadge priority={complaint.priority} />
                    <time dateTime={complaint.created_at} title={formatDateTime(complaint.created_at)} className="text-meta text-ink-500">
                      {formatDate(complaint.created_at)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogTrigger
          render={
            <Button
              variant={student.isActive ? "danger-ghost" : "outline"}
              size="sm"
              disabled={pending}
            />
          }
        >
          {student.isActive ? "Deactivate" : "Reactivate"}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {student.isActive ? "Deactivate this student?" : "Reactivate this student?"}
            </DialogTitle>
            <DialogDescription>
              {student.isActive
                ? "They will be signed out and unable to log in. Their complaints stay on record."
                : "They will be able to log in again. No data is changed except their active status."}
            </DialogDescription>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={student.id} />
            <input type="hidden" name="isActive" value={student.isActive ? "false" : "true"} />
            {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              <Button
                type="submit"
                variant={student.isActive ? "destructive" : "default"}
                disabled={pending}
                aria-busy={pending}
              >
                {pending ? "Saving…" : student.isActive ? "Deactivate" : "Reactivate"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
