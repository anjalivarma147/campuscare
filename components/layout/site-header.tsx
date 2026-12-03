import Link from "next/link"

import { Brand } from "@/components/layout/brand"
import { Button } from "@/components/ui/button"

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#for-admins", label: "For admins" },
] as const

/** Design.md Â§26.1 â€” landing header: brand, section links, Sign in, Register. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-6 px-4 md:px-6">
        <Brand />
        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-sm text-label text-ink-700 hover:text-brand-700"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/login" />}>
            Sign in
          </Button>
          <Button size="sm" nativeButton={false} render={<Link href="/register" />}>
            Register
          </Button>
        </div>
      </div>
    </header>
  )
}
