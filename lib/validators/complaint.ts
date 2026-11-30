import { z } from "zod"

import {
  ATTACHMENT_LIMITS,
  COMPLAINT_PRIORITIES,
} from "@/lib/constants"

/**
 * PRD §22 — one schema for the complaint form and its Server Action. SQL
 * constraints and triggers are the second/third validation tiers.
 */
export const attachmentSchema = z.object({
  path: z.string().min(1).max(500),
  name: z.string().min(1).max(200),
  size: z.number().int().nonnegative().max(ATTACHMENT_LIMITS.maxBytes),
  type: z
    .string()
    .refine(
      (type) =>
        (ATTACHMENT_LIMITS.mimeTypes as readonly string[]).includes(type),
      { message: "Only JPG, PNG and PDF files are accepted." }
    ),
})

export const complaintSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Use at least 5 characters for the title.")
    .max(120, "Keep the title under 120 characters."),
  categoryId: z.uuid("Choose a category."),
  priority: z.enum(COMPLAINT_PRIORITIES),
  description: z
    .string()
    .trim()
    .min(20, "Describe the problem in at least 20 characters.")
    .max(5000, "Keep the description under 5000 characters."),
  /** Client-generated UUID used as the private storage folder name. */
  complaintId: z.uuid(),
  attachments: z
    .array(attachmentSchema)
    .max(ATTACHMENT_LIMITS.maxFiles, "Up to 3 attachments are allowed."),
})

export type ComplaintValues = z.infer<typeof complaintSchema>
export type AttachmentMeta = z.infer<typeof attachmentSchema>

export type ComplaintState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: { id: string; complaintNo: string }
}

export const INITIAL_COMPLAINT_STATE: ComplaintState = {}

export const reopenSchema = z.object({
  complaintId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(10, "Give a reason of at least 10 characters.")
    .max(500, "Keep the reason under 500 characters."),
})

export type ReopenValues = z.infer<typeof reopenSchema>

export const feedbackSchema = z.object({
  complaintId: z.uuid(),
  rating: z.number().int().min(1, "Choose a rating.").max(5),
  comment: z.string().trim().max(1000, "Keep your comment under 1000 characters."),
})

export type FeedbackValues = z.infer<typeof feedbackSchema>

export type ReopenState = { error?: string; success?: boolean }
export type FeedbackState = { error?: string; success?: boolean }
