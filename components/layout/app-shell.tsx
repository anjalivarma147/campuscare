import type { ReactNode } from "react"

import { SidebarNav } from "@/components/layout/sidebar-nav"
import { TopBar } from "@/components/layout/top-bar"
import type { AppVariant } from "@/components/layout/nav-config"
import type { AppUser } from "@/lib/dal"
import { getNotifications } from "@/lib/queries/notifications"

/**
 * Design.md §12/13 — shell shared by both roles: 240 px sidebar on desktop,
 * drawer below 1024 px, 56 px top bar, 1200 px left-aligned content.
 * Nav items are imported inside the Client Components so no icon functions
 * ever cross the Server -> Client boundary.
 */
export async function AppShell({
  user,
  children,
  variant = "student",
}: {
  user: AppUser
  children: ReactNode
  variant?: AppVariant
}) {
  const notifications = await getNotifications(user.id)

  return (
    <div className="flex min-h-full bg-canvas">
      <aside className="hidden w-54 shrink-0 border-r border-line lg:block xl:w-60">
        <SidebarNav user={user} variant={variant} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={user} notifications={notifications} variant={variant} />
        <main
          id="main"
          className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-6"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
