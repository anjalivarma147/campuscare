import type { Metadata } from "next"
import { connection } from "next/server"

import { AddCategoryForm } from "@/components/admin/add-category-form"
import { CategoryForm } from "@/components/admin/admin-forms"
import { PageHeader } from "@/components/layout/page-header"
import { requireAdmin } from "@/lib/dal"
import { getAllCategories } from "@/lib/queries/admin"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Categories" }
export const instant = false

function EditDialog({ category }: { category: { id: string; name: string; description: string | null; is_active: boolean } }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" size="sm" />}>Edit</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit category</DialogTitle>
          <DialogDescription>
            Renaming keeps every existing complaint attached to this category.
            Deactivating removes it from the student form.
          </DialogDescription>
        </DialogHeader>
        <CategoryForm category={category} />
      </DialogContent>
    </Dialog>
  )
}

export default async function CategoriesPage() {
  await connection()
  await requireAdmin()
  const categories = await getAllCategories()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Categories are deactivated, never deleted — old complaints keep their category."
      />

      <section className="rounded-md border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-h3 text-ink-900">Add a category</h2>
        <div className="mt-4">
          <AddCategoryForm />
        </div>
      </section>

      {/* Design.md §15 — table on md+, stacked cards below 768 px. */}
      <div className="hidden overflow-hidden rounded-md border border-line bg-surface shadow-xs md:block">
        <table className="w-full text-body">
          <thead className="bg-surface-alt text-meta text-ink-500">
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-medium">Name</th>
              <th scope="col" className="px-4 py-3 text-left font-medium">Description</th>
              <th scope="col" className="px-4 py-3 text-left font-medium">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {categories.map((category) => (
              <tr key={category.id} className="hover:bg-surface-alt">
                <td className="px-4 py-3 font-medium text-ink-900">{category.name}</td>
                <td className="px-4 py-3 text-ink-500">{category.description ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={category.is_active ? "text-success-600" : "text-danger-600"}>
                    {category.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right"><EditDialog category={category} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {categories.map((category) => (
          <li key={category.id} className="rounded-md border border-line bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body font-medium text-ink-900">{category.name}</span>
              <span className={category.is_active ? "text-meta text-success-600" : "text-meta text-danger-600"}>
                {category.is_active ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="mt-1 text-meta text-ink-500">{category.description ?? "No description"}</p>
            <div className="mt-3 flex justify-end"><EditDialog category={category} /></div>
          </li>
        ))}
      </ul>
    </div>
  )
}
