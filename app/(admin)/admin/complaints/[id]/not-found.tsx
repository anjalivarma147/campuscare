import Link from "next/link"
import { CircleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Same deliberately ambiguous copy on the admin detail route. */
export default function AdminComplaintNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-danger-50">
        <CircleAlert aria-hidden="true" className="size-6 text-danger-600" strokeWidth={1.75} />
      </span>
      <h2 className="text-h2 text-ink-900">This complaint couldn&apos;t be found</h2>
      <p className="max-w-sm text-body text-ink-500">
        This complaint doesn&apos;t exist or isn&apos;t available to you.
      </p>
      <Button variant="outline" nativeButton={false} render={<Link href="/admin/complaints" />}>
        Back to all complaints
      </Button>
    </div>
  )
}
