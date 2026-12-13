import { z } from "zod"

import { COMPLAINT_STATUSES } from "@/lib/constants"

/**
 * Admin mutations share these schemas between the form (instant UX) and the
 * Server Action (authoritative). The database trigger still decides which
 * status transitions are legal — a well-formed request is not an allowed one.
 */
export const statusUpdateSchema = z.object({
  complaintId: z.uuid(),
  status: z.enum(COMPLAINT_STATUSES),
  note: z.string().trim().max(500, "Keep the note under 500 characters."),
})

export const responseSchema = z.object({
  complaintId: z.uuid(),
  body: z
    .string()
    .trim()
    .min(1, "Write a response before sending it.")
    .max(5000, "Keep the response under 5000 characters."),
})

export type StatusUpdateValues = z.infer<typeof statusUpdateSchema>
export type ResponseValues = z.infer<typeof responseSchema>

export type AdminActionState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

export const INITIAL_ADMIN_STATE: AdminActionState = {}
