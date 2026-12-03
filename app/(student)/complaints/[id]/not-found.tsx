import Link from "next/link"
import { CircleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * Design.md §21 — deliberately the same copy as a missing page so complaint
 * IDs cannot be probed for existence.
 */
export default function ComplaintNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-danger-50">
        <CircleAlert aria-hidden="true" className="size-6 text-danger-600" strokeWidth={1.75} />
      </span>
      <h2 className="text-h2 text-ink-900">This complaint couldn&apos;t be found</h2>
      <p className="max-w-sm text-body text-ink-500">
        This complaint doesn&apos;t exist or isn&apos;t available to you.
      </p>
      <Button nativeButton={false} variant="outline" render={<Link href="/complaints" />}>
        Back to my complaints
      </Button>
    </div>
  )
}
