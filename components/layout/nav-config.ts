"use client"

import {
  Bell,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  Settings,
  ChartNoAxesCombined,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
}

/** Design.md §12 — the sidebar never shows links a role cannot reach. */
export const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Complaints", href: "/complaints", icon: FolderOpen },
  { label: "New complaint", href: "/complaints/new", icon: FilePlus2 },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
]

export const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "All complaints", href: "/admin/complaints", icon: FolderOpen },
  { label: "Students", href: "/admin/students", icon: Users },
  { label: "Categories", href: "/admin/categories", icon: Tags },
  { label: "Reports", href: "/admin/reports", icon: ChartNoAxesCombined },
  { label: "Settings", href: "/admin/settings", icon: Settings },
]
