"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"

export function Pagination({
  page,
  total,
  pageSize,
}: {
  page: number
  total: number
  pageSize: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  function go(target: number) {
    const params = new URLSearchParams(searchParams.toString())
    if (target <= 1) params.delete("page")
    else params.set("page", String(target))
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p aria-live="polite" className="text-meta text-ink-500">
        Showing {from}–{to} of {total}
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        {Array.from({ length: pages }).slice(0, 7).map((_, index) => {
          const number = index + 1
          return (
            <Button
              key={number}
              variant={number === page ? "outline" : "ghost"}
              size="sm"
              aria-current={number === page ? "page" : undefined}
              onClick={() => go(number)}
            >
              {number}
            </Button>
          )
        })}
        {pages > 7 ? <span className="px-2 text-meta text-ink-500">… {pages}</span> : null}
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= pages}
          onClick={() => go(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </nav>
    </div>
  )
}
