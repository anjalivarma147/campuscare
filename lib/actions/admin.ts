"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { isTransitionAllowed, type ComplaintStatus } from "@/lib/constants"
import { assertAdmin, getUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import { matchesStatus } from "@/lib/queries/admin"

const statusActionSchema = z.object({
  complaintId: z.uuid(),
  status: z.string().refine(matchesStatus, "Choose an allowed status."),
  note: z.string().trim().max(1000).optional(),
})

const responseSchema = z.object({
  complaintId: z.uuid(),
  body: z.string().trim().min(1, "Write a response first.").max(5000),
})

export type AdminActionState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
  complaintNo?: string
}

/** PRD FR-11 — transition matrix enforced in the DAL and again in the trigger. */
export async function changeStatusAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  try {
    await assertAdmin()
  } catch {
    return { error: "Forbidden" }
  }

  const parsed = statusActionSchema.safeParse({
    complaintId: formData.get("complaintId"),
    status: formData.get("status"),
    note: formData.get("note") ?? undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid status." }

  const supabase = await createClient()
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, status, complaint_no")
    .eq("id", parsed.data.complaintId)
    .maybeSingle()
  if (!complaint) return { error: "Complaint not found." }

  const from = complaint.status as ComplaintStatus
  if (!isTransitionAllowed(from, parsed.data.status as ComplaintStatus, "admin")) {
    return { error: `Transition from ${from} to ${parsed.data.status} is not allowed.` }
  }

  const { error } = await supabase.rpc("set_complaint_status", {
    p_id: parsed.data.complaintId,
    p_status: parsed.data.status,
    p_note: parsed.data.note ?? undefined,
  })
  if (error) return { error: "The status could not be changed." }

  const paths = [
    `/admin/complaints/${parsed.data.complaintId}`,
    `/complaints/${parsed.data.complaintId}`,
    "/admin",
    "/admin/complaints",
    "/notifications",
  ]
  paths.forEach((path) => revalidatePath(path))
  return { success: true, complaintNo: complaint.complaint_no }
}

/** PRD FR-12 — the response author is always the acting admin. */
export async function addResponseAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const user = await getUser()
  if (!user || user.role !== "admin") return { error: "Forbidden" }

  const parsed = responseSchema.safeParse({
    complaintId: formData.get("complaintId"),
    body: formData.get("body"),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid response." }

  const supabase = await createClient()
  const { error } = await supabase.from("responses").insert({
    complaint_id: parsed.data.complaintId,
    author_id: user.id,
    body: parsed.data.body,
  })
  if (error) return { error: "Your response could not be saved." }

  revalidatePath(`/admin/complaints/${parsed.data.complaintId}`)
  revalidatePath(`/complaints/${parsed.data.complaintId}`)
  revalidatePath("/notifications")
  return { success: true }
}

const studentActionSchema = z.object({
  studentId: z.uuid(),
  isActive: z.enum(["true", "false"]),
})

/** PRD FR-13 — deactivate/reactivate, never delete. */
export async function setStudentActiveAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  try {
    await assertAdmin()
  } catch {
    return { error: "Forbidden" }
  }

  const parsed = studentActionSchema.safeParse({
    studentId: formData.get("studentId"),
    isActive: formData.get("isActive"),
  })
  if (!parsed.success) return { error: "Invalid request." }

  // RLS already grants admins UPDATE on profiles; never bypass it with the
  // service key just to make an action work (Rules.md §12.1).
  const supabase = await createClient()
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: parsed.data.isActive === "true" })
    .eq("id", parsed.data.studentId)
    .eq("role", "student")
  if (error) return { error: "The account could not be updated." }

  revalidatePath("/admin/students")
  return { success: true }
}

const categoryActionSchema = z.object({
  categoryId: z.uuid().optional(),
  name: z.string().trim().min(2, "Use at least 2 characters.").max(50),
  description: z.string().trim().max(200).optional(),
  isActive: z.enum(["true", "false"]).optional(),
})

/** PRD FR-14 — create/rename/deactivate, never hard-delete. */
export async function saveCategoryAction(
  _previous: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  try {
    await assertAdmin()
  } catch {
    return { error: "Forbidden" }
  }

  const parsed = categoryActionSchema.safeParse({
    categoryId: formData.get("categoryId") || undefined,
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    isActive: formData.get("isActive") || undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid category." }

  const supabase = await createClient()
  if (parsed.data.categoryId) {
    const { error } = await supabase
      .from("categories")
      .update({
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        is_active: parsed.data.isActive === "true",
      })
      .eq("id", parsed.data.categoryId)
    if (error) return { error: "That name is already in use." }
  } else {
    const { error } = await supabase.from("categories").insert({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
    })
    if (error) return { error: "That name is already in use." }
  }

  revalidatePath("/admin/categories")
  revalidatePath("/complaints/new")
  return { success: true }
}

