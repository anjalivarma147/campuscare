"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LogOut } from "lucide-react"
import { cn } from "cn"

import { logoutAction } from "@/lib/actions/auth"
import type { AppUser } from "@/lib/dal"
import { Brand } from "@/components/layout/brand"
import { STUDENT_NAV, ADMIN_NAV, type NavItem } from "@/components/layout/nav-config"

/**
 * Design.md §12 — 240 px surface sidebar, 36 px nav items, active item in
 * brand-100 with brand-700 text, user footer with sign out. The admin section
 * label gets a 2 px brand edge to signal the different context.
 */
export function SidebarNav({
  role,
  user,
  className,
}: {
  role: "student" | "admin"
  user: AppUser
  className?: string
}) {
  const items: NavItem[] = role === "admin" ? ADMIN_NAV : STUDENT_NAV
  const pathname = usePathname()
  const initials = user.fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <div className={cn("flex h-full flex-col bg-surface", className)}>
      <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
        <Brand />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
        <p
          className={cn(
            "px-2 pb-2 text-meta text-ink-500",
            role === "admin" && "border-l-2 border-brand-700 pl-2"
          )}
        >
          {role === "admin" ? "Administration" : "Student"}
        </p>
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-sm px-2 text-label transition-colors duration-150",
                    active
                      ? "bg-brand-100 font-semibold text-brand-700"
                      : "text-ink-700 hover:bg-surface-alt hover:text-ink-900"
                  )}
                >
                  <item.icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-line px-3 py-3">
        <div className="flex items-center gap-2 px-1">
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-meta font-medium text-brand-700"
          >
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-label text-ink-700">
              {user.fullName}
            </span>
            <span className="block truncate text-meta text-ink-500">
              {user.email}
            </span>
          </span>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="mt-2 flex h-9 w-full items-center gap-2.5 rounded-sm px-2 text-label text-ink-700 transition-colors duration-150 hover:bg-surface-alt hover:text-ink-900"
          >
            <LogOut aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}
