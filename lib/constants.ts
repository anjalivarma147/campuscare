/**
 * CampusCare domain constants — the single source of truth for enums,
 * the PRD §13 transition matrix, and the Design.md §3.2/§3.3 badge colors.
 *
 * Values mirror the database enums in supabase/migrations/00002_schema.sql.
 * Colors are Tailwind class names built from the tokens in app/globals.css;
 * no component may hard-code a hex value (Design.md §3, Rules.md §6.2).
 */

/** PRD §13 — the six lifecycle statuses, in display order. */
export const COMPLAINT_STATUSES = [
  "Submitted",
  "Under Review",
  "In Progress",
  "Resolved",
  "Rejected",
  "Reopened",
] as const
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

/** PRD §15 — priority values. */
export const COMPLAINT_PRIORITIES = [
  "Low",
  "Medium",
  "High",
  "Critical",
] as const
export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number]

/**
 * PRD §13 — the moves an administrator may offer in the UI. The student's
 * Resolved/Rejected → Reopened move is deliberately absent: it belongs to the
 * complaint owner only. The database trigger re-checks every transition, so
 * this map only controls which options are rendered — it is not a security
 * boundary.
 */
export const ADMIN_TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  Submitted: ["Under Review", "Rejected"],
  "Under Review": ["In Progress", "Rejected"],
  "In Progress": ["Resolved", "Rejected"],
  Reopened: ["Under Review", "Rejected"],
  Resolved: [],
  Rejected: [],
}

export function nextAdminStatuses(status: ComplaintStatus): readonly ComplaintStatus[] {
  return ADMIN_TRANSITIONS[status]
}

/** Design.md §3.2 — text + tint pairs, reused by badges and the timeline. */
export const STATUS_BADGE_CLASS: Record<ComplaintStatus, string> = {
  Submitted: "bg-status-submitted-bg text-status-submitted-text",
  "Under Review": "bg-status-under-review-bg text-status-under-review-text",
  "In Progress": "bg-status-in-progress-bg text-status-in-progress-text",
  Resolved: "bg-status-resolved-bg text-status-resolved-text",
  Rejected: "bg-status-rejected-bg text-status-rejected-text",
  Reopened: "bg-status-reopened-bg text-status-reopened-text",
}

/** Solid dot color per status (timeline rail). */
export const STATUS_DOT_CLASS: Record<ComplaintStatus, string> = {
  Submitted: "bg-status-submitted-text",
  "Under Review": "bg-status-under-review-text",
  "In Progress": "bg-status-in-progress-text",
  Resolved: "bg-status-resolved-text",
  Rejected: "bg-status-rejected-text",
  Reopened: "bg-status-reopened-text",
}

/** Design.md §3.3 — priority text + tint pairs. */
export const PRIORITY_BADGE_CLASS: Record<ComplaintPriority, string> = {
  Low: "bg-priority-low-bg text-priority-low-text",
  Medium: "bg-priority-medium-bg text-priority-medium-text",
  High: "bg-priority-high-bg text-priority-high-text",
  Critical: "bg-priority-critical-bg text-priority-critical-text",
}

export const PRIORITY_DOT_CLASS: Record<ComplaintPriority, string> = {
  Low: "bg-priority-low-text",
  Medium: "bg-priority-medium-text",
  High: "bg-priority-high-text",
  Critical: "bg-priority-critical-text",
}

/** PRD §22 — attachment rules (server storage bucket enforces the same). */
export const ATTACHMENT_LIMITS = {
  maxFiles: 3,
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ["image/jpeg", "image/png", "application/pdf"],
  accept: ".jpg,.jpeg,.png,.pdf",
} as const

export const COMPLAINTS_PAGE_SIZE = 20
