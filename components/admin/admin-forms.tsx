"use client"

import { useActionState } from "react"

import { saveCategoryAction, setStudentActiveAction } from "@/lib/actions/admin"
import type { AdminActionState } from "@/lib/actions/admin"
import { ErrorBanner } from "@/components/layout/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const INITIAL: AdminActionState = {}

/** Destructive confirm must state the consequence in one sentence (§17). */
export function DeactivateDialog({
  studentId,
  studentName,
  complaintCount,
  isActive,
}: {
  studentId: string
  studentName: string
  complaintCount: number
  isActive: boolean
}) {
  const [state, action, pending] = useActionState(setStudentActiveAction, INITIAL)

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant={isActive ? "danger-ghost" : "outline"} size="sm" />
        }
      >
        {isActive ? "Deactivate" : "Reactivate"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isActive ? "Deactivate account" : "Reactivate account"}</DialogTitle>
          <DialogDescription>
            {isActive
              ? `Deactivating blocks ${studentName} from logging in. Their ${complaintCount} complaints stay on record.`
              : `${studentName} will be able to sign in again.`}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="studentId" value={studentId} />
          <input type="hidden" name="isActive" value={isActive ? "false" : "true"} />
          {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
          <DialogFooter>
            <Button type="submit" variant={isActive ? "destructive" : "default"} disabled={pending}>
              {pending ? "Working…" : isActive ? "Deactivate" : "Reactivate"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function CategoryForm({
  category,
}: {
  category?: { id: string; name: string; description: string | null; is_active: boolean }
}) {
  const [state, action, pending] = useActionState(saveCategoryAction, INITIAL)

  return (
    <form action={action} className="flex flex-col gap-3">
      {category ? <input type="hidden" name="categoryId" value={category.id} /> : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`name-${category?.id ?? "new"}`}>Name</Label>
        <Input
          id={`name-${category?.id ?? "new"}`}
          name="name"
          defaultValue={category?.name}
          minLength={2}
          maxLength={50}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`desc-${category?.id ?? "new"}`}>Description (optional)</Label>
        <Input
          id={`desc-${category?.id ?? "new"}`}
          name="description"
          defaultValue={category?.description ?? ""}
          maxLength={200}
        />
      </div>
      {category ? (
        <input type="hidden" name="isActive" value={category.is_active ? "true" : "false"} />
      ) : null}
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
      <DialogFooter>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : category ? "Save" : "Add category"}
        </Button>
      </DialogFooter>
    </form>
  )
}
