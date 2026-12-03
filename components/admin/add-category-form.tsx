"use client"

import { useActionState } from "react"

import { saveCategoryAction } from "@/lib/actions/admin"
import type { AdminActionState } from "@/lib/actions/admin"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const INITIAL: AdminActionState = {}

export function AddCategoryForm() {
  const [state, action, pending] = useActionState(saveCategoryAction, INITIAL)

  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="new-category">Category name</Label>
        <Input id="new-category" name="name" minLength={2} maxLength={50} required placeholder="e.g. Sports" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="new-description">Description (optional)</Label>
        <Input id="new-description" name="description" maxLength={200} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add category"}
      </Button>
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
    </form>
  )
}
