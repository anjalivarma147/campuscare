"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"

import { ErrorBanner } from "@/components/layout/error-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  createCategoryAction,
  renameCategoryAction,
  toggleCategoryActiveAction,
} from "@/lib/actions/admin-management"
import type { AdminCategoryRow } from "@/lib/queries/admin-management"
import {
  INITIAL_MANAGEMENT_STATE,
  type AdminManagementActionState,
} from "@/lib/validators/admin-management"

/** PRD FR-14 / Design.md §26 — the primary "Add category" action. */
export function AddCategoryButton() {
  const router = useRouter()
  const [state, action, pending] = useActionState(createCategoryAction, INITIAL_MANAGEMENT_STATE)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const handled = useRef(false)

  useEffect(() => {
    if (pending) handled.current = false
  }, [pending])

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setOpen(false)
    setName("")
    setDescription("")
    void import("sonner").then(({ toast }) => toast.success("Category added"))
    router.refresh()
  }, [state.success, router])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" className="size-4" />
        Add category
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a category</DialogTitle>
          <DialogDescription>
            New categories are active immediately and appear in the student complaint form.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-category-name">Name</Label>
            <Input
              id="new-category-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={50}
              placeholder="E.g. Library"
              aria-invalid={Boolean(state.fieldErrors?.name)}
            />
            {state.fieldErrors?.name ? (
              <p className="text-meta text-danger-600">{state.fieldErrors.name}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-category-description">Description (optional)</Label>
            <Textarea
              id="new-category-description"
              name="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              maxLength={300}
              placeholder="What kind of complaints belong here?"
              aria-invalid={Boolean(state.fieldErrors?.description)}
            />
            {state.fieldErrors?.description ? (
              <p className="text-meta text-danger-600">{state.fieldErrors.description}</p>
            ) : null}
          </div>
          {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || name.trim().length < 2} aria-busy={pending}>
              {pending ? "Adding…" : "Add category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** PRD FR-14 — editable list; deactivating is a soft delete, never a delete. */
export function AdminCategoriesManager({ categories }: { categories: AdminCategoryRow[] }) {
  if (categories.length === 0) {
    return (
      <div className="rounded-md border border-line bg-surface p-6 text-body text-ink-500 shadow-xs">
        No categories yet. Use “Add category” to create the first one.
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {categories.map((category) => (
        <li
          key={category.id}
          className="flex flex-col gap-4 rounded-md border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-start sm:justify-between"
        >
          <CategoryDetails category={category} />
          <CategoryControls category={category} />
        </li>
      ))}
    </ul>
  )
}

function CategoryDetails({ category }: { category: AdminCategoryRow }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-body font-medium text-ink-900">{category.name}</h2>
        {!category.is_active ? <Badge variant="secondary">Inactive</Badge> : null}
        <Badge variant="outline">
          {category.complaintCount} {category.complaintCount === 1 ? "complaint" : "complaints"}
        </Badge>
      </div>
      <p className="mt-1 text-meta text-ink-500">
        {category.description || "No description"}
      </p>
      <p className="mt-1 text-meta text-ink-500">
        Hidden from new complaints when inactive; history is preserved.
      </p>
    </div>
  )
}

function CategoryControls({ category }: { category: AdminCategoryRow }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <RenameForm category={category} />
      <ActiveToggle category={category} />
    </div>
  )
}

function RenameForm({ category }: { category: AdminCategoryRow }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(renameCategoryAction, INITIAL_MANAGEMENT_STATE)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(category.name)
  const handled = useRef(false)

  useEffect(() => {
    if (pending) handled.current = false
  }, [pending])

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    setEditing(false)
    void import("sonner").then(({ toast }) => toast.success("Category renamed"))
    router.refresh()
  }, [state.success, router])

  if (!editing) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setName(category.name)
          setEditing(true)
        }}
      >
        Rename
      </Button>
    )
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={category.id} />
      <Input
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={50}
        aria-label={`Rename ${category.name}`}
        aria-invalid={Boolean(state.fieldErrors?.name)}
        className="w-[180px]"
      />
      <Button type="submit" size="sm" disabled={pending || name.trim().length < 2} aria-busy={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
        Cancel
      </Button>
      {state.fieldErrors?.name ? (
        <p className="w-full text-meta text-danger-600">{state.fieldErrors.name}</p>
      ) : null}
    </form>
  )
}

function ActiveToggle({ category }: { category: AdminCategoryRow }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    toggleCategoryActiveAction,
    INITIAL_MANAGEMENT_STATE
  )
  const handled = useRef(false)

  useEffect(() => {
    if (pending) handled.current = false
  }, [pending])

  useEffect(() => {
    if (!state.success || handled.current) return
    handled.current = true
    void import("sonner").then(({ toast }) =>
      toast.success(category.is_active ? "Category deactivated" : "Category activated")
    )
    router.refresh()
  }, [state.success, router, category.is_active])

  return (
    <form action={action}>
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="isActive" value={category.is_active ? "false" : "true"} />
      <Button
        type="submit"
        variant={category.is_active ? "default" : "outline"}
        size="sm"
        role="switch"
        aria-checked={category.is_active}
        aria-label={`${category.is_active ? "Deactivate" : "Activate"} ${category.name}`}
        disabled={pending}
        aria-busy={pending}
      >
        {category.is_active ? "Active" : "Inactive"}
      </Button>
      {state.error ? (
        <p className="mt-1 text-meta text-danger-600">{state.error}</p>
      ) : null}
    </form>
  )
}
