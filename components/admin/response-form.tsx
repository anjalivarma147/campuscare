"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { addAdminResponseAction } from "@/lib/actions/admin"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { INITIAL_ADMIN_STATE } from "@/lib/validators/admin"

/** PRD FR-12 — a real reply; the insert trigger notifies the student. */
export function ResponseForm({ complaintId }: { complaintId: string }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    addAdminResponseAction,
    INITIAL_ADMIN_STATE
  )
  const [body, setBody] = useState("")
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setBody("")
    void import("sonner").then(({ toast }) => toast.success("Response sent to the student"))
    router.refresh()
  }, [state.success, router])

  return (
    <form action={action} className="flex max-w-[560px] flex-col gap-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-response">Your response</Label>
        <Textarea
          id="admin-response"
          name="body"
          rows={5}
          maxLength={5000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Explain what was done and what happens next"
        />
      </div>
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      <Button type="submit" disabled={pending || body.trim().length === 0} aria-busy={pending}>
        {pending ? "Sending…" : "Send response"}
      </Button>
    </form>
  )
}
