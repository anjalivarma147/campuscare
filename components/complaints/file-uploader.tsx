"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Check, CircleAlert, FileText, Upload, X } from "lucide-react"
import { cn } from "cn"

import { ATTACHMENT_LIMITS } from "@/lib/constants"
import { createClient } from "@/lib/supabase/client"
import type { AttachmentMeta } from "@/lib/validators/complaint"

type UploadItem = {
  key: string
  name: string
  size: number
  type: string
  path?: string
  progress: number
  status: "uploading" | "done" | "error" | "rejected"
  error?: string
}

async function getAccessToken() {
  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  return session?.access_token
}

function formatSize(bytes: number) {
  return bytes < 1_048_576
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1_048_576).toFixed(1)} MB`
}

/**
 * Design.md §10 / PRD §22 — dashed 96 px drop zone, real upload progress,
 * inline rejection reasons and remove. Files go straight to their final
 * `{user_id}/{complaint_id}/` folder in the private bucket.
 */
export function FileUploader({
  userId,
  complaintId,
  disabled = false,
  onChange,
  onBusyChange,
}: {
  userId: string
  complaintId: string
  disabled?: boolean
  onChange: (files: AttachmentMeta[]) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [items, setItems] = useState<UploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const xhrs = useRef(new Map<string, XMLHttpRequest>())
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    onChange(
      items
        .filter((item) => item.status === "done" && item.path)
        .map((item) => ({
          path: item.path!,
          name: item.name,
          size: item.size,
          type: item.type,
        }))
    )
  }, [items, onChange])

  useEffect(() => {
    onBusyChange(items.some((item) => item.status === "uploading"))
  }, [items, onBusyChange])

  const patch = useCallback((key: string, changes: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...changes } : item))
    )
  }, [])

  const upload = useCallback(
    async (file: File, key: string, path: string) => {
      const token = await getAccessToken()
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL
      const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      if (!token || !url || !publicKey) {
        patch(key, { status: "error", error: "Session expired. Sign in again." })
        return
      }

      const xhr = new XMLHttpRequest()
      xhrs.current.set(key, xhr)
      xhr.open(
        "POST",
        `${url}/storage/v1/object/attachments/${path
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`
      )
      xhr.setRequestHeader("apikey", publicKey)
      xhr.setRequestHeader("Authorization", `Bearer ${token}`)
      xhr.setRequestHeader("x-upsert", "false")
      xhr.setRequestHeader("Content-Type", file.type)
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          patch(key, { progress: Math.round((event.loaded / event.total) * 100) })
        }
      }
      xhr.onload = () => {
        xhrs.current.delete(key)
        patch(key, {
          status: xhr.status >= 200 && xhr.status < 300 ? "done" : "error",
          progress: xhr.status >= 200 && xhr.status < 300 ? 100 : 0,
          error: xhr.status >= 200 && xhr.status < 300 ? undefined : "Upload failed. Remove and try again.",
        })
      }
      xhr.onerror = () => {
        xhrs.current.delete(key)
        patch(key, { status: "error", error: "Connection lost. Remove and try again." })
      }
      xhr.send(file)
    },
    [patch]
  )

  const addFiles = useCallback(
    (files: FileList | null) => {
      if (!files?.length) return
      const existing = items.filter((item) => item.status !== "rejected").length
      const available = Math.max(0, ATTACHMENT_LIMITS.maxFiles - existing)
      const fresh: UploadItem[] = []

      Array.from(files).forEach((file, index) => {
        const key = crypto.randomUUID()
        if (index >= available) {
          fresh.push({
            key,
            name: file.name,
            size: file.size,
            type: file.type,
            progress: 0,
            status: "rejected",
            error: `Only ${ATTACHMENT_LIMITS.maxFiles} files are allowed.`,
          })
          return
        }
        if (!(ATTACHMENT_LIMITS.mimeTypes as readonly string[]).includes(file.type)) {
          fresh.push({
            key,
            name: file.name,
            size: file.size,
            type: file.type,
            progress: 0,
            status: "rejected",
            error: "Only JPG, PNG or PDF files are accepted.",
          })
          return
        }
        if (file.size > ATTACHMENT_LIMITS.maxBytes) {
          fresh.push({
            key,
            name: file.name,
            size: file.size,
            type: file.type,
            progress: 0,
            status: "rejected",
            error: "Files must be 5 MB or smaller.",
          })
          return
        }

        const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_")
        const path = `${userId}/${complaintId}/${key}-${safeName}`
        fresh.push({
          key,
          name: file.name,
          size: file.size,
          type: file.type,
          path,
          progress: 0,
          status: "uploading",
        })
        void upload(file, key, path)
      })

      setItems((current) => [...current, ...fresh])
    },
    [items, upload, userId, complaintId]
  )

  const remove = useCallback(async (item: UploadItem) => {
    xhrs.current.get(item.key)?.abort()
    xhrs.current.delete(item.key)
    if (item.path && item.status === "done") {
      const supabase = createClient()
      await supabase.storage.from("attachments").remove([item.path])
    }
    setItems((current) => current.filter((entry) => entry.key !== item.key))
  }, [])

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ATTACHMENT_LIMITS.accept}
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          addFiles(event.target.files)
          event.target.value = ""
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          addFiles(event.dataTransfer.files)
        }}
        className={cn(
          "flex h-24 w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-ink-300 text-center transition-colors duration-150 hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50",
          dragging && "bg-brand-50"
        )}
      >
        <Upload aria-hidden="true" className="size-5 text-brand-700" strokeWidth={1.75} />
        <span className="text-label text-ink-700">
          Drop files here or browse
        </span>
        <span className="text-meta text-ink-500">
          JPG, PNG, PDF · up to 5 MB each, 3 max
        </span>
      </button>

      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-3 rounded-sm border border-line px-3 py-2"
            >
              <FileText aria-hidden="true" className="size-4 shrink-0 text-ink-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-label text-ink-700">{item.name}</p>
                {item.status === "uploading" ? (
                  <>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink-300/50">
                      <div
                        className="h-full rounded-full bg-brand-700 transition-[width] duration-150"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-meta text-ink-500">Uploading… {item.progress}%</p>
                  </>
                ) : item.status === "error" || item.status === "rejected" ? (
                  <p className="mt-0.5 flex items-center gap-1 text-meta text-danger-600">
                    <CircleAlert aria-hidden="true" className="size-3" />
                    {item.error}
                  </p>
                ) : (
                  <p className="mt-0.5 flex items-center gap-1 text-meta text-ink-500">
                    <Check aria-hidden="true" className="size-3 text-success-600" />
                    {formatSize(item.size)} · attached
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                disabled={disabled}
                onClick={() => void remove(item)}
                className="rounded-sm p-1 text-ink-500 hover:bg-surface-alt hover:text-danger-600"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
