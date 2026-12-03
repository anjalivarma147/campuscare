"use client"

import { Download } from "lucide-react"

import { Button } from "@/components/ui/button"

/** PRD §19 — exact CSV columns. Mirrors `ExportRow` in lib/queries/admin.ts. */
export type CsvRow = {
  complaint_no: string
  created_at: string
  student: string
  category: string
  priority: string
  status: string
  resolved_at: string
  days_to_resolve: string
}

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

/** A quote, comma or newline forces quoting; embedded quotes are doubled. */
function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * ADR-10 — the CSV is assembled in the browser from the rows the server
 * already filtered, so the export count always equals the table count.
 */
export function CsvExportButton({
  rows,
  filename,
  count,
  variant = "outline",
}: {
  rows: CsvRow[]
  filename: string
  count: number
  variant?: "default" | "outline"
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
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <Button onClick={download} variant={variant} disabled={rows.length === 0}>
      <Download aria-hidden="true" className="size-4" />
      Export CSV
      <span className="tabular text-meta opacity-70">({count})</span>
    </Button>
  )
}
