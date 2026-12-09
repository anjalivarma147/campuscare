"use client"

import {
  Bell,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
}

/** Student navigation links available in the authenticated app shell. */
export const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Complaints", href: "/complaints", icon: FolderOpen },
  { label: "New complaint", href: "/complaints/new", icon: FilePlus2 },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
]
