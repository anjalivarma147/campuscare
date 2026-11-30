"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Star } from "lucide-react"
import { cn } from "cn"

import { submitFeedbackAction } from "@/lib/actions/feedback"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/** Design.md §25 — one-shot rating widget; there is no edit path anywhere. */
export function FeedbackForm({ complaintId }: { complaintId: string }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(submitFeedbackAction, {})
  const [rating, setRating] = useState(0)
  const handled = useRef(false)

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    void import("sonner").then(({ toast }) => toast.success("Thanks — your feedback is on record"))
    router.refresh()
  }, [state.success, router])

  return (
    <form action={action} className="flex max-w-[560px] flex-col gap-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <input type="hidden" name="rating" value={rating} />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-label font-medium text-ink-700">Your rating</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating from 1 to 5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
              onClick={() => setRating(value)}
              className="rounded-sm p-1 text-ink-300 hover:text-warning-600"
            >
              <Star
                aria-hidden="true"
                className={cn(
                  "size-7",
                  value <= rating && "fill-current text-warning-600"
                )}
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="feedback-comment">Comment (optional)</Label>
        <Textarea
          id="feedback-comment"
          name="comment"
          rows={4}
          maxLength={1000}
          placeholder="What went well? What could be better?"
        />
      </div>
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      <Button type="submit" disabled={pending || rating === 0} aria-busy={pending}>
        {pending ? "Submitting…" : "Submit feedback"}
      </Button>
    </form>
  )
}
