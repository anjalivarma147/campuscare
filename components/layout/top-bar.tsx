"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, CheckCircle2, ChevronDown } from "lucide-react"

import { MobileNav } from "@/components/layout/mobile-nav"
import { STUDENT_NAV, ADMIN_NAV, type NavItem } from "@/components/layout/nav-config"
import { logoutAction } from "@/lib/actions/auth"
import type { AppUser } from "@/lib/dal"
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
  role,
  unreadCount = 0,
}: {
  user: AppUser
  role: "student" | "admin"
  unreadCount?: number
}) {
  const items: NavItem[] = role === "admin" ? ADMIN_NAV : STUDENT_NAV
  const pathname = usePathname()
  const current = items.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  )

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <MobileNav role={role} user={user} />
        <h2 className="truncate text-h2 text-ink-900">
          {current?.label ?? "CampusCare"}
        </h2>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="relative"
                aria-label="Notifications"
              />
            }
          >
            <Bell aria-hidden="true" className="size-[18px]" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 flex size-3.5 items-center justify-center rounded-full bg-danger-500 text-[9px] font-semibold text-surface"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-80 rounded-md p-3 shadow-sm ring-line"
          >
            <p className="text-h3 text-ink-900">Notifications</p>
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <CheckCircle2
                aria-hidden="true"
                className="size-6 text-success-600"
                strokeWidth={1.75}
              />
              <p className="text-body text-ink-500">You&apos;re all caught up.</p>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 px-2 font-normal"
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
                <Link
                  href={role === "admin" ? "/admin/settings" : "/settings"}
                />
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
