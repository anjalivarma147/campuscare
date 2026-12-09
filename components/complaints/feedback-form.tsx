"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Star } from "lucide-react"
import { cn } from "cn"

import { submitFeedbackAction } from "@/lib/actions/feedback"
import { ErrorBanner } from "@/components/layout/error-state"
import { EmptyState } from "@/components/layout/empty-state"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

type ExistingFeedback = { rating: number; comment: string | null }

/** Read-only record of a submitted rating — one-shot, no edit path (Design.md §25). */
export function FeedbackSummary({ feedback }: { feedback: ExistingFeedback }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-h3 text-ink-900">Your feedback</h2>
      <div className="flex items-center gap-1" aria-label={`${feedback.rating} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            aria-hidden="true"
            className={`size-4 ${index < feedback.rating ? "fill-current text-warning-600" : "text-ink-300"}`}
          />
        ))}
      </div>
      {feedback.comment ? <p className="text-body text-ink-700">{feedback.comment}</p> : null}
      <p className="text-meta text-ink-500">Your feedback is on record and cannot be edited.</p>
    </div>
  )
}

/**
 * Design.md §25 — one-shot rating widget; there is no edit path anywhere.
 *
 * The page keeps this component MOUNTED for the owner at all times and passes
 * the saved row as `existing` (rendering the summary instead of the form).
 * Unmounting it when the feedback arrived — as the page used to — killed the
 * success effect below: the revalidated RSC payload lands in the same commit as
 * `state.success`, so the component was removed before its effect could run and
 * the confirmation toast was never shown (diagnosed during the 5.4 production
 * smoke analysis).
 *
 * `allowed` is the PRD §17 rule: feedback exists only for Resolved/Rejected
 * complaints. The parent passes it from the server so the form is never offered
 * for an active complaint, where the RLS insert policy would reject the write.
 */
export function FeedbackForm({
  complaintId,
  existing = null,
  allowed = true,
}: {
  complaintId: string
  existing?: ExistingFeedback | null
  allowed?: boolean
}) {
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

  if (existing) return <FeedbackSummary feedback={existing} />

  if (!allowed) {
    return (
      <EmptyState
        icon={Star}
        title="You can give feedback after a complaint is rejected or solved."
        description="Feedback becomes available after this complaint is resolved or rejected."
        className="py-10"
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-h3 text-ink-900">Share your feedback</h2>
      <p className="text-body text-ink-500">
        Rate how this was handled. You can only submit feedback once.
      </p>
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
    </div>
  )
}
