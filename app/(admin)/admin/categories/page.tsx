import type { Metadata } from "next"
import { connection } from "next/server"

import {
  AddCategoryButton,
  AdminCategoriesManager,
} from "@/components/admin/admin-categories-manager"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getAdminCategories } from "@/lib/queries/admin-management"

export const metadata: Metadata = { title: "Categories" }
export const instant = false

/** PRD FR-14 — create, rename and deactivate categories without deleting them. */
export default async function AdminCategoriesPage() {
  await connection()
  await requireAdmin()
  const categories = await getAdminCategories()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Manage the categories students can choose from. Deactivating hides a category from new complaints; existing complaints keep their category."
        actions={<AddCategoryButton />}
      />
      <AdminCategoriesManager categories={categories} />
    </div>
  )
}
