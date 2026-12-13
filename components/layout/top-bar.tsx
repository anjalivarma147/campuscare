"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown } from "lucide-react"

import { MobileNav } from "@/components/layout/mobile-nav"
import { NotificationsMenu } from "@/components/layout/notifications-menu"
import { navFor, type AppVariant } from "@/components/layout/nav-config"
import { logoutAction } from "@/lib/actions/auth"
import type { AppUser } from "@/lib/dal"
import type { NotificationRow } from "@/lib/queries/notifications"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Design.md §13 — 56 px top bar: active page title on the left, bell and user
 * menu on the right. The bell is a working shell; notification rows and the
 * unread badge are wired to real data in Wave 3.
 */
export function TopBar({
  user,
  notifications,
  variant = "student",
}: {
  user: AppUser
  notifications: NotificationRow[]
  variant?: AppVariant
}) {
  const pathname = usePathname()
  const current = navFor(variant).find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  )
  const detailBase = variant === "admin" ? "/admin/complaints" : "/complaints"

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <MobileNav user={user} variant={variant} />
        <h2 className="truncate text-h2 text-ink-900">
          {current?.label ?? "CampusCare"}
        </h2>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <NotificationsMenu
          userId={user.id}
          notifications={notifications}
          basePath={detailBase}
        />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 px-2 font-normal min-h-11 lg:min-h-8"
              />
            }
          >
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-full bg-brand-100 text-meta font-medium text-brand-700"
            >
              {user.fullName
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </span>
            <span className="hidden text-label sm:inline">
              {user.fullName.split(" ")[0]}
            </span>
            <ChevronDown aria-hidden="true" className="size-3.5 text-ink-500" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 rounded-md p-1.5 shadow-sm ring-line"
          >
            <DropdownMenuLabel className="flex flex-col gap-0.5 py-2 text-label font-medium text-ink-900">
              {user.fullName}
              <span className="text-meta font-normal text-ink-500">
                {user.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-line" />
            <DropdownMenuItem
              render={
                <Link href="/settings" />
              }
            >
              Settings
            </DropdownMenuItem>
            {/* The button submits a real Server Action; it is not a dead link. */}
            <form
              id="topbar-signout-form"
              action={logoutAction}
              className="hidden"
            />
            <DropdownMenuItem
              variant="destructive"
              nativeButton
              render={<button type="submit" form="topbar-signout-form" />}
            >
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
