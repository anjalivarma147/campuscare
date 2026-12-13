"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"

import { markAllNotificationsRead, markNotificationRead } from "@/lib/actions/notifications"
import { formatDate, formatRelative } from "@/lib/format"
import type { NotificationRow } from "@/lib/queries/notifications"
import { useMounted } from "@/components/layout/use-mounted"
import { Button } from "@/components/ui/button"
import { cn } from "cn"

export function NotificationsList({
  items,
  basePath = "/complaints",
}: {
  items: NotificationRow[]
  basePath?: string
}) {
  const router = useRouter()
  const mounted = useMounted()
  const unread = items.filter((item) => !item.is_read).length

  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface shadow-xs">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-label text-ink-700">{unread} unread</p>
        {unread > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void markAllNotificationsRead().then(() => router.refresh())
            }}
          >
            Mark all as read
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-16 text-center text-body text-ink-500">
          You&apos;re all caught up.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn("flex items-start gap-3 px-4 py-3", !item.is_read && "bg-brand-50")}
            >
              <div className="min-w-0 flex-1">
                <p className="text-label font-medium text-ink-900">{item.title}</p>
                <p className="mt-0.5 text-body text-ink-700">{item.body}</p>
                <time dateTime={item.created_at} className="mt-1 block text-meta text-ink-500">
                  {mounted ? formatRelative(item.created_at) : formatDate(item.created_at)}
                </time>
                {item.complaint_id ? (
                  <Link
                    href={`${basePath}/${item.complaint_id}`}
                    className="mt-1 inline-block rounded-sm text-meta text-brand-700 hover:underline"
                  >
                    View complaint
                  </Link>
                ) : null}
              </div>
              {!item.is_read ? (
                <button
                  type="button"
                  aria-label={`Mark ${item.title} as read`}
                  onClick={() => {
                    void markNotificationRead(item.id).then(() => router.refresh())
                  }}
                  className="rounded-sm p-1.5 text-ink-500 hover:bg-surface-alt hover:text-brand-700"
                >
                  <Check aria-hidden="true" className="size-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
