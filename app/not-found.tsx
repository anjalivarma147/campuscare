import Link from "next/link"
import { CircleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Design.md Â§21 â€” identical shape for unknown URLs and unavailable rows. */
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-danger-50">
        <CircleAlert aria-hidden="true" className="size-6 text-danger-600" strokeWidth={1.75} />
      </span>
      <h2 className="text-h2 text-ink-900">This page couldn&apos;t be found</h2>
      <p className="max-w-sm text-body text-ink-500">
        Check the address, or return to the home page.
      </p>
      <Button variant="outline" nativeButton={false} render={<Link href="/" />}>Back to home</Button>
    </div>
  )
}
