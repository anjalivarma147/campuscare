/**
 * CampusCare domain constants — the single source of truth for enums,
 * the PRD §13 transition matrix, and the Design.md §3.2/§3.3 badge colors.
 *
 * Values mirror the database enums in supabase/migrations/00002_schema.sql.
 * Colors are Tailwind class names built from the tokens in app/globals.css;
 * no component may hard-code a hex value (Design.md §3, Rules.md §6.2).
 */

/** PRD §7 — exactly two roles, ever. */
export const USER_ROLES = ["student", "admin"] as const
export type UserRole = (typeof USER_ROLES)[number]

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

/** Enforced by complaint_history / notifications CHECK constraints. */
export const NOTIFICATION_TYPES = [
  "status_changed",
  "admin_response",
  "feedback_request",
  "reopen",
  "new_complaint",
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/**
 * PRD §13 transition matrix for administrators. Students have exactly one
 * move of their own: Resolved|Rejected → Reopened (with a reason).
 */
export const ADMIN_TRANSITIONS: Record<
  ComplaintStatus,
  readonly ComplaintStatus[]
> = {
  Submitted: ["Under Review", "Rejected"],
  "Under Review": ["In Progress", "Rejected"],
  "In Progress": ["Resolved", "Rejected"],
  Resolved: [],
  Rejected: [],
  Reopened: ["Under Review", "Rejected"],
}

/** Terminal states a student may reopen from (PRD §13). */
export const STUDENT_REOPEN_FROM = ["Resolved", "Rejected"] as const

export function isTransitionAllowed(
  from: ComplaintStatus,
  to: ComplaintStatus,
  role: UserRole
): boolean {
  if (role === "admin") {
    const allowed: readonly ComplaintStatus[] = ADMIN_TRANSITIONS[from]
    return allowed.includes(to)
  }
  return (
    to === "Reopened" &&
    (STUDENT_REOPEN_FROM as readonly ComplaintStatus[]).includes(from)
  )
}

/** The transitions an admin may offer in the status control for `from`. */
export function nextAdminStatuses(
  from: ComplaintStatus
): readonly ComplaintStatus[] {
  return ADMIN_TRANSITIONS[from]
}

/** Design.md §3.2 — text + tint pairs, reused by badges, timeline, charts. */
export const STATUS_BADGE_CLASS: Record<ComplaintStatus, string> = {
  Submitted: "bg-status-submitted-bg text-status-submitted-text",
  "Under Review": "bg-status-under-review-bg text-status-under-review-text",
  "In Progress": "bg-status-in-progress-bg text-status-in-progress-text",
  Resolved: "bg-status-resolved-bg text-status-resolved-text",
  Rejected: "bg-status-rejected-bg text-status-rejected-text",
  Reopened: "bg-status-reopened-bg text-status-reopened-text",
}

/** Solid dot color per status (timeline rail, chart slices, legends). */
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

/**
 * Recharts needs actual fill values, not Tailwind classes. These reference the
 * same CSS variables as the badges (Design.md §3.2/§3.3) so a status keeps its
 * hue in the timeline, the badge and every chart — no hex in chart components.
 */
export const STATUS_CHART_COLOR: Record<ComplaintStatus, string> = {
  Submitted: "var(--status-submitted-text)",
  "Under Review": "var(--status-under-review-text)",
  "In Progress": "var(--status-in-progress-text)",
  Resolved: "var(--status-resolved-text)",
  Rejected: "var(--status-rejected-text)",
  Reopened: "var(--status-reopened-text)",
}

export const PRIORITY_CHART_COLOR: Record<ComplaintPriority, string> = {
  Low: "var(--priority-low-text)",
  Medium: "var(--priority-medium-text)",
  High: "var(--priority-high-text)",
  Critical: "var(--priority-critical-text)",
}

/** Design.md §3.4 — palette order for unlabelled series (category bars). */
export const CHART_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
] as const

/** PRD §22 — attachment rules (server storage bucket enforces the same). */
export const ATTACHMENT_LIMITS = {
  maxFiles: 3,
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ["image/jpeg", "image/png", "application/pdf"],
  accept: ".jpg,.jpeg,.png,.pdf",
} as const

export const COMPLAINTS_PAGE_SIZE = 20

/** Shared by the analytics query and the URL-driven period selector. */
export const ANALYTICS_PERIODS = [7, 30, 90] as const
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number]

export function normalizePeriod(value: string | undefined): AnalyticsPeriod {
  const days = Number(value)
  return ANALYTICS_PERIODS.find((period) => period === days) ?? 30
}

/** Human-readable ID shape generated by the database trigger (PRD §12). */
export const COMPLAINT_NO_PATTERN = /^CC-\d{4}-\d{6}$/

export const APP_NAME = "CampusCare"
