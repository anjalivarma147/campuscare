"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import {
  feedbackSchema,
  type FeedbackState,
} from "@/lib/validators/complaint"

/** PRD FR-06 / AC-06 — one immutable rating per complaint, only when terminal. */
export async function submitFeedbackAction(
  _previous: FeedbackState,
  formData: FormData
): Promise<FeedbackState> {
  const user = await requireUser()
  const parsed = feedbackSchema.safeParse({
    complaintId: formData.get("complaintId"),
    rating: Number(formData.get("rating")),
    comment: formData.get("comment") ?? "",
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your rating and try again." }
  }

  const supabase = await createClient()

  // PRD §17 and RLS `feedback_insert_own_resolved`: the write is only legal
  // from a terminal state. Checking here turns an otherwise opaque RLS denial
  // into a message the student can act on (the form is also hidden in the UI).
  const { data: complaint } = await supabase
    .from("complaints")
    .select("status")
    .eq("id", parsed.data.complaintId)
    .maybeSingle()
  if (!complaint || !["Resolved", "Rejected"].includes(complaint.status)) {
    return {
      error: "You can give feedback only after a complaint is rejected or solved.",
    }
  }

  const { error } = await supabase.from("feedback").insert({
    complaint_id: parsed.data.complaintId,
    student_id: user.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment || null,
  })
  if (error) {
    // AC-06 — the unique constraint on complaint_id is the source of truth.
    if (error.code === "23505") {
      return { error: "You've already rated this complaint." }
    }
    return { error: "Feedback could not be saved. Try again." }
  }

  revalidatePath(`/complaints/${parsed.data.complaintId}`)
  revalidatePath("/admin")
  return { success: true }
}
