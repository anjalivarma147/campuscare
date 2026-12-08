"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { reopenComplaintAction } from "@/lib/actions/complaints"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/**
 * PRD §13 — action dialog (520 px): reopen with a 10–500 character reason.
 *
 * The parent keeps this component MOUNTED across the status change and only
 * passes `allowed=false` once the complaint leaves a terminal state. Unmounting
 * it instead (as the page used to) killed the success effect below: the
 * revalidated RSC payload that flips the status arrives in the same commit as
 * `state.success`, so the component was removed before its effect could run and
 * the confirmation toast was never shown (diagnosed during the 5.4 production
 * smoke analysis).
 */
export function ReopenDialog({
  complaintId,
  allowed = true,
}: {
  complaintId: string
  allowed?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(reopenComplaintAction, {})
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setOpen(false)
    void import("sonner").then(({ toast }) => toast.success("Complaint reopened"))
    router.refresh()
  }, [state.success, router])

  if (!allowed) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        Reopen complaint
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Reopen this complaint</DialogTitle>
          <DialogDescription>
            Tell the administrator why this case is not resolved yet. Your
            reason becomes part of the permanent case history.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="complaintId" value={complaintId} />
          <Label htmlFor="reason">Reason</Label>
          <Textarea
            id="reason"
            name="reason"
            rows={4}
            minLength={10}
            maxLength={500}
            required
            placeholder="What is still unresolved?"
          />
          {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {pending ? "Reopening…" : "Reopen"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
