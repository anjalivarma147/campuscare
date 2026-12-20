import { z } from "zod"

/**
 * Validation for the two admin management surfaces (PRD FR-13 / FR-14).
 * The same schemas run in the client forms (instant feedback) and inside the
 * Server Actions (authoritative). Uniqueness is enforced by the database and
 * translated to a friendly field error in the action.
 */

/** PRD §22 — category name: 2–50 chars, trimmed, unique (unique index in SQL). */
export const categoryNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(50, "Keep the name under 50 characters.")

export const createCategorySchema = z.object({
  name: categoryNameSchema,
  description: z
    .string()
    .trim()
    .max(300, "Keep the description under 300 characters."),
})

export const renameCategorySchema = z.object({
  id: z.uuid(),
  name: categoryNameSchema,
})

/** FormData carries "true"/"false" explicitly — an absent value is invalid. */
const activeFlag = z
  .enum(["true", "false"])
  .transform((value) => value === "true")

export const toggleCategorySchema = z.object({
  id: z.uuid(),
  isActive: activeFlag,
})

export const toggleStudentSchema = z.object({
  id: z.uuid(),
  isActive: activeFlag,
})

export type AdminManagementActionState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

export const INITIAL_MANAGEMENT_STATE: AdminManagementActionState = {}
