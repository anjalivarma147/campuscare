"use client"

import {
  BarChart3,
  Bell,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
}

/** Which shell a signed-in user is viewing; never used for authorization. */
export type AppVariant = "student" | "admin"

/** Student navigation links available in the authenticated app shell. */
export const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Complaints", href: "/complaints", icon: FolderOpen },
  { label: "New complaint", href: "/complaints/new", icon: FilePlus2 },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
]

/** Admin navigation — the same design system, one step denser. */
export const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Complaints", href: "/admin/complaints", icon: FolderOpen },
  { label: "Students", href: "/admin/students", icon: Users },
  { label: "Categories", href: "/admin/categories", icon: Tags },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
]

export function navFor(variant: AppVariant): NavItem[] {
  return variant === "admin" ? ADMIN_NAV : STUDENT_NAV
}
