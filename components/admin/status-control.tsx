"use client"

import { useState, useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { ADMIN_TRANSITIONS, type ComplaintStatus } from "@/lib/constants"
import { addResponseAction, changeStatusAction } from "@/lib/actions/admin"
import { StatusBadge } from "@/components/complaints/status-badge"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

/** PRD §17 — only allowed transitions are offered; the server and trigger recheck. */
export function StatusControl({
  complaintId,
  status,
}: {
  complaintId: string
  status: ComplaintStatus
}) {
  const router = useRouter()
  const [state, action, pending] = useActionState(changeStatusAction, {})
  const [target, setTarget] = useState<ComplaintStatus | "">("")
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setTarget("")
    void import("sonner").then(({ toast: t }) =>
      t.success(`Status changed to ${target || "the selected status"}`)
    )
    router.refresh()
  }, [state.success, target, router])

  const options = ADMIN_TRANSITIONS[status]

  if (options.length === 0) {
    return <p className="text-meta text-ink-500">No further transitions available.</p>
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="new-status">Change status</Label>
      <Select value={target || undefined} onValueChange={(value) => setTarget(value as ComplaintStatus)}>
        <SelectTrigger id="new-status" className="w-[190px]">
          <SelectValue placeholder="Choose next status" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>{option}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {target ? (
        <Dialog>
          <DialogTrigger render={<Button variant="outline" size="sm" />}>
            Update to {target}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update status</DialogTitle>
              <DialogDescription>
                From <StatusBadge status={status} /> to <StatusBadge status={target} />.
                The student will be notified. Add a note for the case history.
              </DialogDescription>
            </DialogHeader>
            <form action={action} className="flex flex-col gap-3">
              <input type="hidden" name="complaintId" value={complaintId} />
              <input type="hidden" name="status" value={target} />
              <Label htmlFor="status-note">Note (optional)</Label>
              <Textarea id="status-note" name="note" rows={3} maxLength={1000} />
              {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  {pending ? "Updating…" : "Confirm update"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}

/** Design.md §10 — admin reply composer; author is set by the Server Action. */
export function ResponseComposer({ complaintId }: { complaintId: string }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(addResponseAction, {})
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    void import("sonner").then(({ toast: t }) => t.success("Response sent to the student"))
    router.refresh()
  }, [state.success, router])

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="complaintId" value={complaintId} />
      <Label htmlFor="admin-response">Write a response</Label>
      <Textarea
        id="admin-response"
        name="body"
        rows={4}
        maxLength={5000}
        required
        placeholder="Tell the student what you did and what happens next."
      />
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      <Button type="submit" className="self-start" disabled={pending} aria-busy={pending}>
        {pending ? "Sending…" : "Send response"}
      </Button>
    </form>
  )
}
