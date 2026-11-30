"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import {
  complaintSchema,
  reopenSchema,
  type AttachmentMeta,
  type ComplaintState,
  type ReopenState,
} from "@/lib/validators/complaint"
import type { Database, Json } from "@/types/database"

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form")
    if (!result[key]) result[key] = issue.message
  }
  return result
}

/**
 * PRD FR-03/FR-04 — insert with a client-generated UUID so uploads can live in
 * their final `{user_id}/{complaint_id}/` folder before the row exists. The
 * database trigger generates the human-readable CC-number, never the client.
 */
export async function createComplaintAction(
  _previous: ComplaintState,
  formData: FormData
): Promise<ComplaintState> {
  const user = await requireUser()
  let attachments: AttachmentMeta[] = []

  try {
    attachments = JSON.parse(String(formData.get("attachments") ?? "[]"))
  } catch {
    return { error: "Attachment details were invalid. Try again." }
  }

  const parsed = complaintSchema.safeParse({
    title: formData.get("title"),
    categoryId: formData.get("categoryId"),
    priority: formData.get("priority"),
    description: formData.get("description"),
    complaintId: formData.get("complaintId"),
    attachments,
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  // Storage paths must be inside this caller's own folder.
  for (const file of parsed.data.attachments) {
    if (!file.path.startsWith(`${user.id}/`) || file.path.includes("..")) {
      return { error: "An attachment was outside your folder. Try again." }
    }
  }

  const supabase = await createClient()
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", parsed.data.categoryId)
    .eq("is_active", true)
    .maybeSingle()
  if (!category) {
    return {
      error: "That category is no longer available. Choose another one.",
      fieldErrors: { categoryId: "Choose an active category." },
    }
  }

  const { data, error } = await supabase
    .from("complaints")
    .insert({
      id: parsed.data.complaintId,
      student_id: user.id,
      category_id: parsed.data.categoryId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      attachments: parsed.data.attachments as unknown as Json,
      // The BEFORE INSERT trigger generates complaint_no, so generated types
      // cannot express that the column is optional for the application.
    } as unknown as Database["public"]["Tables"]["complaints"]["Insert"])
    .select("id, complaint_no")
    .single()

  if (error || !data) {
    // No orphan files: remove whatever was uploaded for this draft.
    if (parsed.data.attachments.length > 0) {
      await supabase.storage
        .from("attachments")
        .remove(parsed.data.attachments.map((file) => file.path))
    }
    return {
      error: "Your complaint could not be submitted. Nothing was saved — try again.",
    }
  }

  revalidatePath("/complaints")
  revalidatePath("/dashboard")
  revalidatePath("/admin")
  // The client shows the copyable ID toast, then routes to the detail page.
  return {
    success: { id: data.id, complaintNo: data.complaint_no },
  }
}

/** PRD FR-05 / AC-05 — student-only Reopen from a terminal state, with reason. */
export async function reopenComplaintAction(
  _previous: ReopenState,
  formData: FormData
): Promise<ReopenState> {
  await requireUser()
  const parsed = reopenSchema.safeParse({
    complaintId: formData.get("complaintId"),
    reason: formData.get("reason"),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a reason and try again." }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc("set_complaint_status", {
    p_id: parsed.data.complaintId,
    p_status: "Reopened",
    p_note: parsed.data.reason,
  })
  if (error) {
    return { error: "This complaint cannot be reopened right now." }
  }

  revalidatePath(`/complaints/${parsed.data.complaintId}`)
  revalidatePath("/complaints")
  revalidatePath("/admin")
  revalidatePath("/notifications")
  return { success: true }
}
