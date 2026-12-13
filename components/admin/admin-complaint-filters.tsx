"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from "@/lib/constants"

/**
 * Same URL-driven filter pattern as the student list, plus a student-name
 * search. All values are synced to the query string so reports are bookmarkable.
 */
export function AdminComplaintFilters({
  categories,
}: {
  categories: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [search, setSearch] = useState(params.get("q") ?? "")
  const [student, setStudent] = useState(params.get("student") ?? "")

  const status = params.get("status") ?? ""
  const category = params.get("category") ?? ""
  const priority = params.get("priority") ?? ""

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString())
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete("page")
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== (params.get("q") ?? "")) update("q", search.trim())
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (student !== (params.get("student") ?? "")) update("student", student.trim())
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student])

  const chips = [
    status ? { key: "status", label: `Status: ${status}` } : null,
    priority ? { key: "priority", label: `Priority: ${priority}` } : null,
    category
      ? {
          key: "category",
          label: `Category: ${categories.find((c) => c.id === category)?.name ?? category}`,
        }
      : null,
    params.get("q") ? { key: "q", label: `Search: ${params.get("q")}` } : null,
    params.get("student") ? { key: "student", label: `Student: ${params.get("student")}` } : null,
  ].filter(Boolean) as Array<{ key: string; label: string }>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search aria-hidden="true" className="absolute top-2.5 left-2.5 size-4 text-ink-500" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title or complaint ID"
            aria-label="Search complaints"
            className="pl-8"
          />
        </div>
        <div className="relative min-w-[180px] flex-1 sm:max-w-[220px]">
          <Search aria-hidden="true" className="absolute top-2.5 left-2.5 size-4 text-ink-500" />
          <Input
            value={student}
            onChange={(event) => setStudent(event.target.value)}
            placeholder="Student name"
            aria-label="Search by student name"
            className="pl-8"
          />
        </div>
        <Select
          key={`status-${status}`}
          defaultValue={status || null}
          onValueChange={(value) => update("status", String(value ?? ""))}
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
          onValueChange={(value) => update("category", String(value ?? ""))}
        >
          <SelectTrigger aria-label="Filter by category" className="w-[150px]">
            <SelectValue placeholder="Category" />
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
          onValueChange={(value) => update("priority", String(value ?? ""))}
        >
          <SelectTrigger aria-label="Filter by priority" className="w-[140px]">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            {COMPLAINT_PRIORITIES.map((item) => (
              <SelectItem key={item} value={item}>{item}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => update(chip.key, "")}
              className="flex items-center gap-1 rounded-sm bg-brand-50 px-2 py-1 text-meta text-brand-700 hover:bg-brand-100"
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label}
              <X aria-hidden="true" className="size-3" />
            </button>
          ))}
          <Button variant="ghost" size="sm" onClick={() => router.replace(pathname, { scroll: false })}>
            Reset
          </Button>
        </div>
      ) : null}
    </div>
  )
}
