"use client"

import { useState } from "react"
import { Menu } from "lucide-react"

import { SidebarNav } from "@/components/layout/sidebar-nav"
import type { AppVariant } from "@/components/layout/nav-config"
import type { AppUser } from "@/lib/dal"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog"

/**
 * Design.md §23 — below 1024 px the sidebar becomes an off-canvas drawer with
 * a shadow, opened by a hamburger in the 56 px top bar. Backdrop/Escape close
 * it; clicking a nav link closes it too.
 */
export function MobileNav({
  user,
  variant = "student",
}: {
  user: AppUser
  variant?: AppVariant
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="lg:hidden"
            aria-label="Open navigation"
          />
        }
      >
        <Menu aria-hidden="true" className="size-[18px]" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-dvh w-[280px] max-w-none -translate-x-0 -translate-y-0 rounded-none border-r border-line p-0 shadow-lg sm:max-w-none"
        onClickCapture={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false)
        }}
      >
        <SidebarNav user={user} variant={variant} />
      </DialogContent>
    </Dialog>
  )
}
