"use client"

import { startTransition, useEffect, useRef, useState, useActionState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { FileUploader } from "@/components/complaints/file-uploader"
import { ErrorBanner } from "@/components/layout/error-state"
import { FieldError } from "@/components/layout/field-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  COMPLAINT_PRIORITIES,
  PRIORITY_DOT_CLASS,
} from "@/lib/constants"
import { createComplaintAction } from "@/lib/actions/complaints"
import {
  complaintSchema,
  INITIAL_COMPLAINT_STATE,
  type AttachmentMeta,
  type ComplaintValues,
} from "@/lib/validators/complaint"
import { cn } from "cn"

/**
 * Design.md Â§10 â€” one 640 px column: Title â†’ Category â†’ Priority â†’
 * Description â†’ Attachments â†’ sticky Submit/Cancel. One Zod schema drives the
 * client and the Server Action.
 */
export function ComplaintForm({
  userId,
  categories,
}: {
  userId: string
  categories: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(
    createComplaintAction,
    INITIAL_COMPLAINT_STATE
  )
  const [draftId] = useState(() => crypto.randomUUID())
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([])
  const [uploading, setUploading] = useState(false)
  const redirected = useRef(false)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ComplaintValues>({
    resolver: zodResolver(complaintSchema),
    mode: "onBlur",
    defaultValues: {
      title: "",
      categoryId: "",
      priority: "Medium",
      description: "",
      complaintId: draftId,
      attachments: [],
    },
  })

  const descriptionLength = useWatch({ control, name: "description" })?.length ?? 0
  const selectedCategory = useWatch({ control, name: "categoryId" })

  useEffect(() => {
    if (!state.success || redirected.current) return
    redirected.current = true
    const { id, complaintNo } = state.success
    // Sonner is client-only: importing it statically makes Next.js evaluate
    // Date.now() while prerendering the page shell.
    void import("sonner").then(({ toast }) => {
      toast.success(`Complaint submitted Â· ${complaintNo}`, {
        duration: 4000,
        action: {
          label: "Copy ID",
          onClick: () => void navigator.clipboard.writeText(complaintNo),
        },
      })
    })
    router.push(`/complaints/${id}`)
  }, [state.success, router])

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData()
    formData.set("title", values.title)
    formData.set("categoryId", values.categoryId)
    formData.set("priority", values.priority)
    formData.set("description", values.description)
    formData.set("complaintId", draftId)
    formData.set("attachments", JSON.stringify(attachments))
    startTransition(() => action(formData))
  })

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex w-full max-w-[640px] flex-col gap-5 pb-24"
    >
      {state.error ? <ErrorBanner>{state.error}</ErrorBanner> : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          placeholder="What is the problem?"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "title-error" : "title-help"}
          {...register("title")}
        />
        {errors.title ? (
          <FieldError id="title-error">{errors.title.message}</FieldError>
        ) : (
          <p id="title-help" className="text-meta text-ink-500">
            5â€“120 characters.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="categoryId">Category</Label>
        <Select
          value={selectedCategory || null}
          onValueChange={(value) =>
            setValue("categoryId", value ?? "", { shouldValidate: true })
          }
        >
          <SelectTrigger id="categoryId" className="w-full">
            {/* Base UI cannot resolve the item label once the popup unmounts its
                items, and would print the raw category UUID instead. Resolve the
                name from the Select's own value so it shows immediately. */}
            <SelectValue placeholder="Choose a category">
              {(value) =>
                categories.find((category) => category.id === value)?.name ??
                "Choose a category"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError id="category-error">
          {errors.categoryId?.message ?? state.fieldErrors?.categoryId}
        </FieldError>
        {errors.categoryId || state.fieldErrors?.categoryId ? (
          <input type="hidden" aria-invalid="true" aria-describedby="category-error" />
        ) : null}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-label font-medium text-ink-700">Priority</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COMPLAINT_PRIORITIES.map((priority) => (
            <label key={priority} className="cursor-pointer">
              <input
                type="radio"
                value={priority}
                {...register("priority")}
                className="peer sr-only"
              />
              <span className="flex h-9 items-center justify-center gap-2 rounded-sm border border-line text-label text-ink-700 peer-checked:border-brand-700 peer-checked:bg-brand-100 peer-checked:text-brand-700 peer-focus-visible:ring-2 peer-focus-visible:ring-focus">
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 rounded-full", PRIORITY_DOT_CLASS[priority])}
                />
                {priority}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          rows={6}
          placeholder="Describe what happened, when it started and anything an administrator should know."
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? "description-error" : "description-help"}
          {...register("description")}
        />
        {errors.description ? (
          <FieldError id="description-error">{errors.description.message}</FieldError>
        ) : null}
        <p
          id="description-help"
          className={cn(
            "self-end text-meta text-ink-500",
            descriptionLength > 4500 && "text-danger-600"
          )}
        >
          {descriptionLength} / 5000
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-label font-medium text-ink-700">
          Supporting documents (optional)
        </legend>
        <FileUploader
          userId={userId}
          complaintId={draftId}
          disabled={isPending}
          onChange={setAttachments}
          onBusyChange={setUploading}
        />
      </fieldset>

      <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface py-4">
        <Button type="submit" disabled={isPending || uploading} aria-busy={isPending}>
          {isPending ? "Submittingâ€¦" : "Submit complaint"}
        </Button>
        <Button
          variant="outline"
          nativeButton={false} render={<Link href="/complaints" />}
          disabled={isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
