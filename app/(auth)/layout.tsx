import type { ReactNode } from "react"

import { Brand } from "@/components/layout/brand"

/**
 * Design.md §26.1 — centered auth shell on --canvas: brand mark, one card-width
 * column. The page itself sets 400 px (login) or 440 px (register).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <header className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-6">
        <Brand />
      </header>
      <main
        id="main"
        className="flex flex-1 items-start justify-center px-4 pt-4 pb-16 md:px-6 md:pt-10"
      >
        {children}
      </main>
    </div>
  )
}
