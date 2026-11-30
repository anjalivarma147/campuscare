import { format, formatDistanceToNowStrict } from "date-fns"

/**
 * Design.md §25 — `12 Jun 2026` in tables, `12 Jun 2026, 09:15` in detail,
 * relative ("2 h ago") in notifications. Always format on the server or in a
 * Client Component after mount — never during static render for "now" values.
 */
export type DateInput = string | number | Date

export function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value)
}

export function formatDate(value: DateInput): string {
  return format(toDate(value), "d MMM yyyy")
}

export function formatDateTime(value: DateInput): string {
  return format(toDate(value), "d MMM yyyy, HH:mm")
}

export function formatRelative(value: DateInput): string {
  const date = toDate(value)
  const diffMs = Date.now() - date.getTime()

  if (diffMs < 60_000) return "just now"
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)} m ago`
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)} h ago`
  if (diffMs < 604_800_000) return `${Math.floor(diffMs / 86_400_000)} d ago`

  return formatDistanceToNowStrict(date, { addSuffix: true })
}
