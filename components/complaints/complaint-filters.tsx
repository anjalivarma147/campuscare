"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from "@/lib/constants"

/**
 * Design.md §13/§15 — all search and filter state lives in the URL so reload
 * and browser Back restore it. Search is debounced by 300 ms.
 */
export function ComplaintFilters({
  categories,
  students,
  showDate = false,
}: {
  categories: Array<{ id: string; name: string }>
  /** Admin-only: student and date filters (PRD §18). */
  students?: Array<{ id: string; full_name: string }>
  showDate?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [search, setSearch] = useState(searchParams.get("q") ?? "")

  const status = searchParams.get("status") ?? ""
  const category = searchParams.get("category") ?? ""
  const priority = searchParams.get("priority") ?? ""
  const student = searchParams.get("student") ?? ""
  const dateFrom = searchParams.get("from") ?? ""
  const dateTo = searchParams.get("to") ?? ""

  function update(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    params.delete("page")
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== (searchParams.get("q") ?? "")) update("q", search.trim())
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const chips = [
    status ? { key: "status", label: `Status: ${status}` } : null,
    category
      ? { key: "category", label: `Category: ${categories.find((c) => c.id === category)?.name ?? category}` }
      : null,
    priority ? { key: "priority", label: `Priority: ${priority}` } : null,
    student
      ? {
          key: "student",
          label: `Student: ${students?.find((s) => s.id === student)?.full_name ?? student}`,
        }
      : null,
    dateFrom ? { key: "from", label: `From: ${dateFrom}` } : null,
    dateTo ? { key: "to", label: `To: ${dateTo}` } : null,
    searchParams.get("q") ? { key: "q", label: `Search: ${searchParams.get("q")}` } : null,
  ].filter(Boolean) as Array<{ key: string; label: string }>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search aria-hidden="true" className="absolute top-2.5 left-2.5 size-4 text-ink-500" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title or ID"
            aria-label="Search complaints"
            className="pl-8"
          />
        </div>
        {/* Uncontrolled with a URL-derived key: the trigger updates on click, and
            browser Back/Forward or "Reset" remounts it with the restored value. */}
        <Select
          key={`status-${status}`}
          defaultValue={status || null}
          onValueChange={(value) => update("status", value ?? "")}
        >
          <SelectTrigger aria-label="Filter by status" className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {COMPLAINT_STATUSES.map((item) => (
              <SelectItem key={item} value={item}>{item}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          key={`category-${category}`}
          defaultValue={category || null}
          onValueChange={(value) => update("category", value ?? "")}
        >
          <SelectTrigger aria-label="Filter by category" className="w-[150px]">
            {/* The value is a UUID — resolve its label from the Select's own
                value so the trigger never shows the raw id (URL state updates
                asynchronously, and popup item labels are gone when closed). */}
            <SelectValue placeholder="Category">
              {(value) => categories.find((item) => item.id === value)?.name ?? "Category"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {categories.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          key={`priority-${priority}`}
          defaultValue={priority || null}
          onValueChange={(value) => update("priority", value ?? "")}
        >
          <SelectTrigger aria-label="Filter by priority" className="w-[150px]">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            {COMPLAINT_PRIORITIES.map((item) => (
              <SelectItem key={item} value={item}>{item}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {students ? (
          <Select
            key={`student-${student}`}
            defaultValue={student || null}
            onValueChange={(value) => update("student", value ?? "")}
          >
            <SelectTrigger aria-label="Filter by student" className="w-[150px]">
              <SelectValue placeholder="Student">
                {(value) => students.find((item) => item.id === value)?.full_name ?? "Student"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {students.map((item) => (
                <SelectItem key={item.id} value={item.id}>{item.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {showDate ? (
          <>
            <Input
              type="date"
              aria-label="Filed from"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => update("from", event.target.value)}
              className="w-[150px]"
            />
            <Input
              type="date"
              aria-label="Filed to"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => update("to", event.target.value)}
              className="w-[150px]"
            />
          </>
        ) : null}
        {chips.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => router.replace(pathname, { scroll: false })}>
            Reset
          </Button>
        ) : null}
      </div>

      {chips.length > 0 ? (
        <div aria-label="Active filters" className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => update(chip.key, "")}
              className="inline-flex items-center gap-1 rounded-sm bg-brand-100 px-2 py-1 text-meta text-brand-700"
            >
              {chip.label}
              <X aria-hidden="true" className="size-3" />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
