"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireAdmin } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import {
  responseSchema,
  statusUpdateSchema,
  type AdminActionState,
} from "@/lib/validators/admin"

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form")
    if (!result[key]) result[key] = issue.message
  }
  return result
}

function revalidateCase(complaintId: string) {
  revalidatePath("/admin")
  revalidatePath("/admin/complaints")
  revalidatePath(`/admin/complaints/${complaintId}`)
  // The student's own detail view and bell must reflect the change too.
  revalidatePath(`/complaints/${complaintId}`)
  revalidatePath("/notifications")
}

/**
 * PRD FR-11 / AC-03 — admin status change. The RPC is security-invoker: it
 * grants no privileges, sets the history note, and lets the database trigger
 * enforce the §13 transition matrix. Notifications to the student are created
 * by that trigger, never by this action or the browser.
 */
export async function updateComplaintStatusAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  await requireAdmin()
  const parsed = statusUpdateSchema.safeParse({
    complaintId: formData.get("complaintId"),
    status: formData.get("status"),
    note: formData.get("note") ?? "",
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc("set_complaint_status", {
    p_id: parsed.data.complaintId,
    p_status: parsed.data.status,
    p_note: parsed.data.note || undefined,
  })
  if (error) {
    // The trigger's message is authoritative but never shown verbatim.
    return { error: "That status change isn't allowed. Refresh and try again." }
  }

  // The acting admin is recorded in complaint_history by the DB trigger.
  revalidateCase(parsed.data.complaintId)
  return { success: true }
}

/** PRD FR-12 — admin reply; the insert trigger notifies the complaint owner. */
export async function addAdminResponseAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const admin = await requireAdmin()
  const parsed = responseSchema.safeParse({
    complaintId: formData.get("complaintId"),
    body: formData.get("body"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("responses").insert({
    complaint_id: parsed.data.complaintId,
    author_id: admin.id,
    body: parsed.data.body,
  })
  if (error) return { error: "Your response could not be sent. Try again." }

  revalidateCase(parsed.data.complaintId)
  return { success: true }
}
