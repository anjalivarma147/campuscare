"use client"

import { Download } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import type { ReportCsvRow } from "@/lib/queries/admin-reports"

/** PRD §19 — these eight columns, in this order, and nothing else. */
const HEADERS = [
  "complaint_no",
  "created_at",
  "student",
  "category",
  "priority",
  "status",
  "resolved_at",
  "days_to_resolve",
] as const

/** A comma, quote or newline forces quoting; embedded quotes are doubled. */
function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * ADR-10 — the CSV is assembled in the browser from the rows the server
 * already filtered, so the export count always equals the filtered table count.
 */
export function ExportCsvButton({
  rows,
  filename,
  className,
}: {
  rows: ReportCsvRow[]
  filename: string
  className?: string
}) {
  function download() {
    const lines = [
      HEADERS.join(","),
      ...rows.map((row) => HEADERS.map((header) => cell(row[header] ?? "")).join(",")),
    ]
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = filename
    anchor.style.display = "none"
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={download}
      disabled={rows.length === 0}
      className={cn(className)}
    >
      <Download aria-hidden="true" className="size-4" />
      Export CSV
      <span className="tabular text-meta opacity-70">({rows.length})</span>
    </Button>
  )
}
