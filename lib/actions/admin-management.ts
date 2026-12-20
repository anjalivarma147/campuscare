"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireAdmin } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import {
  createCategorySchema,
  renameCategorySchema,
  toggleCategorySchema,
  toggleStudentSchema,
  type AdminManagementActionState,
} from "@/lib/validators/admin-management"

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form")
    if (!result[key]) result[key] = issue.message
  }
  return result
}

/** Management changes surface on the admin pages and the student category picker. */
function revalidateManagement() {
  revalidatePath("/admin")
  revalidatePath("/admin/students")
  revalidatePath("/admin/categories")
  revalidatePath("/complaints/new")
}

function isDuplicate(error: { code?: string }): boolean {
  return error.code === "23505"
}

/**
 * PRD FR-13 — deactivate / reactivate a student. Only `is_active` is written;
 * the `role` column is never touched (and the DB trigger blocks it anyway).
 * The `role = student` predicate means an admin account cannot be toggled here.
 */
export async function toggleStudentActiveAction(
  _previous: AdminManagementActionState,
  formData: FormData
): Promise<AdminManagementActionState> {
  await requireAdmin()
  const parsed = toggleStudentSchema.safeParse({
    id: formData.get("id"),
    isActive: formData.get("isActive"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.id)
    .eq("role", "student")

  if (error) return { error: "The account could not be updated. Try again." }

  revalidateManagement()
  return { success: true }
}

/** PRD FR-14 — add a category. New categories start active. */
export async function createCategoryAction(
  _previous: AdminManagementActionState,
  formData: FormData
): Promise<AdminManagementActionState> {
  await requireAdmin()
  const parsed = createCategorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("categories").insert({
    name: parsed.data.name,
    description: parsed.data.description || null,
    is_active: true,
  })
  if (error) {
    if (isDuplicate(error)) {
      return {
        error: "That category already exists.",
        fieldErrors: { name: "A category with this name already exists." },
      }
    }
    return { error: "The category could not be added. Try again." }
  }

  revalidateManagement()
  return { success: true }
}

/** PRD FR-14 — inline rename. Soft change only; the id and FKs stay intact. */
export async function renameCategoryAction(
  _previous: AdminManagementActionState,
  formData: FormData
): Promise<AdminManagementActionState> {
  await requireAdmin()
  const parsed = renameCategorySchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from("categories")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id)
  if (error) {
    if (isDuplicate(error)) {
      return {
        error: "That category already exists.",
        fieldErrors: { name: "A category with this name already exists." },
      }
    }
    return { error: "The category could not be renamed. Try again." }
  }

  revalidateManagement()
  return { success: true }
}

/** PRD FR-14 — active toggle is a soft delete: hidden from new complaints, history kept. */
export async function toggleCategoryActiveAction(
  _previous: AdminManagementActionState,
  formData: FormData
): Promise<AdminManagementActionState> {
  await requireAdmin()
  const parsed = toggleCategorySchema.safeParse({
    id: formData.get("id"),
    isActive: formData.get("isActive"),
  })
  if (!parsed.success) {
    return {
      error: "Fix the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from("categories")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.id)
  if (error) return { error: "The category could not be updated. Try again." }

  revalidateManagement()
  return { success: true }
}
