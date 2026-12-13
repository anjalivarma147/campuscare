"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bell, CheckCheck } from "lucide-react"

import { markAllNotificationsRead, markNotificationRead } from "@/lib/actions/notifications"
import { formatDate, formatRelative } from "@/lib/format"
import { useMounted } from "@/components/layout/use-mounted"
import { createClient } from "@/lib/supabase/client"
import type { NotificationRow } from "@/lib/queries/notifications"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "cn"
import type { RealtimeChannel } from "@supabase/supabase-js"

/**
 * Design.md §13/§16 — bell with unread pill and a 380 px popover. Realtime
 * INSERT events refresh the server data; `router.refresh()` is the fallback
 * that also covers a dropped channel.
 */
export function NotificationsMenu({
  userId,
  notifications,
  basePath = "/complaints",
}: {
  userId: string
  notifications: NotificationRow[]
  /** Admin notifications link into /admin/complaints, students into /complaints. */
  basePath?: string
}) {
  const router = useRouter()
  const mounted = useMounted()
  const [optimisticRead, setOptimisticRead] = useState<Set<string>>(new Set())

  useEffect(() => {
    const supabase = createClient()
    let cancelled = false
    let channel: RealtimeChannel | null = null

    // Realtime validates the `user_id` filter with the role carried by the join's
    // access_token. Joining before the cookie session is restored sends the join as
    // `anon`, which has no privilege on `notifications`, and Supabase permanently
    // rejects the subscription ("invalid column for filter user_id"). Restore the
    // session and attach the token *before* subscribing; if that fails we still
    // subscribe and rely on the router.refresh fallback.
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession()
        if (data.session) await supabase.realtime.setAuth(data.session.access_token)
      } catch (e) {
        console.error("realtime auth token unavailable; subscribing unauthenticated", e)
      }
      if (cancelled) return
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          () => router.refresh()
        )
        .subscribe()
    })()

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId, router])

  const items = notifications.map((item) =>
    item.is_read || optimisticRead.has(item.id) ? { ...item, is_read: true } : item
  )
  const unread = items.filter((item) => !item.is_read).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="relative lg:size-8"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          />
        }
      >
        <Bell aria-hidden="true" className="size-[18px]" />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 flex size-3.5 items-center justify-center rounded-full bg-danger-500 text-[9px] font-semibold text-surface"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 rounded-md p-2 shadow-sm ring-line">
        <div className="flex items-center justify-between px-2 py-1">
          <p className="text-h3 text-ink-900">Notifications</p>
          {unread > 0 ? (
            <button
              type="button"
              onClick={() => {
                setOptimisticRead(
                  (current) => new Set([...current, ...notifications.map((n) => n.id)])
                )
                void markAllNotificationsRead().then(() => router.refresh())
              }}
              className="flex items-center gap-1 rounded-sm text-meta text-brand-700 hover:underline"
            >
              <CheckCheck aria-hidden="true" className="size-3.5" />
              Mark all read
            </button>
          ) : null}
        </div>

        {items.length === 0 ? (
          <p className="px-2 py-6 text-center text-body text-ink-500">
            You&apos;re all caught up.
          </p>
        ) : (
          <ul className="mt-1 max-h-[60vh] overflow-y-auto">
            {items.map((item) => (
              <li key={item.id}>
                <DropdownMenuItem
                  className={cn("flex-col items-start gap-0.5 py-2", !item.is_read && "bg-brand-50")}
                  nativeButton={false}
                  onClick={() => {
                  setOptimisticRead((current) => new Set(current).add(item.id))
                  void markNotificationRead(item.id).then(() => router.refresh())
                  }}
                  render={
                    item.complaint_id ? (
                      <Link href={`${basePath}/${item.complaint_id}`} />
                    ) : undefined
                  }
                >
                  <span className="text-label text-ink-900">{item.title}</span>
                  <span className="text-meta text-ink-500">{item.body}</span>
                  <time dateTime={item.created_at} className="text-meta text-ink-500">
                    {mounted ? formatRelative(item.created_at) : formatDate(item.created_at)}
                  </time>
                </DropdownMenuItem>
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
