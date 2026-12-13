"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { updateComplaintStatusAction } from "@/lib/actions/admin"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { ComplaintStatus } from "@/lib/constants"
import { INITIAL_ADMIN_STATE } from "@/lib/validators/admin"

/**
 * Design.md §16 / PRD §13 — the status control offers only the transitions
 * this administrator may perform. The options are a UX hint passed by the
 * server; the database trigger is the authority and re-checks the move.
 */
export function StatusControl({
  complaintId,
  allowedNext,
}: {
  complaintId: string
  allowedNext: readonly ComplaintStatus[]
}) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    updateComplaintStatusAction,
    INITIAL_ADMIN_STATE
  )
  const [next, setNext] = useState<string>(allowedNext[0] ?? "")
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    void import("sonner").then(({ toast }) => toast.success("Status updated — the student was notified"))
    router.refresh()
  }, [state.success, router])

  if (allowedNext.length === 0) {
    return (
      <p className="text-body text-ink-500">
        This complaint is in a final state. The student can reopen it if needed.
      </p>
    )
  }

  return (
    <form action={action} className="flex max-w-[560px] flex-col gap-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <input type="hidden" name="status" value={next} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-status">Move to</Label>
        <Select
          value={next || null}
          onValueChange={(value) => setNext(String(value ?? ""))}
        >
          <SelectTrigger id="admin-status" aria-label="New status" className="w-full">
            <SelectValue placeholder="Choose a status" />
          </SelectTrigger>
          <SelectContent>
            {allowedNext.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-status-note">Note (optional)</Label>
        <Textarea
          id="admin-status-note"
          name="note"
          rows={3}
          maxLength={500}
          placeholder="Add context for the case history"
        />
        <p className="text-meta text-ink-500">Recorded in the timeline and shown to the student.</p>
      </div>
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      <Button type="submit" disabled={pending || !next} aria-busy={pending}>
        {pending ? "Updating…" : "Update status"}
      </Button>
    </form>
  )
}
