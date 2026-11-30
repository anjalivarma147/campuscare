import Link from "next/link"

import { Brand } from "@/components/layout/brand"

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#for-admins", label: "For admins" },
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Register" },
] as const

/** Design.md §26.1 — footer on --canvas-dark: links, college note, ©. */
export function SiteFooter() {
  return (
    <footer className="bg-canvas-dark">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-12 md:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="flex max-w-sm flex-col gap-3">
            <Brand invert />
            <p className="text-body text-surface-alt/70">
              A student complaint management system for colleges. Submit once,
              follow the case file, and keep every step on record.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3">
            {LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-sm text-label text-surface-alt/80 hover:text-surface"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="border-t border-surface/15 pt-6 text-meta text-surface-alt/60">
          © 2026 CampusCare · Complaints are visible only to the student who
          filed them and college administrators.
        </p>
      </div>
    </footer>
  )
}
