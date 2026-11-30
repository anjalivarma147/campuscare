import { CircleAlert } from "lucide-react"

/**
 * Design.md §10/§21 — field error: 12 px --danger-600 with CircleAlert,
 * tied to its input through `aria-describedby` by the form.
 */
export function FieldError({
  id,
  children,
}: {
  id: string
  children?: string
}) {
  if (!children) return null

  return (
    <p id={id} className="flex items-center gap-1 text-meta text-danger-600">
      <CircleAlert aria-hidden="true" className="size-3 shrink-0" />
      {children}
    </p>
  )
}
