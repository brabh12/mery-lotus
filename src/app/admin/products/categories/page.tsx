import type { Metadata } from "next"

import { PageHeader } from "@/components/admin/page-header"
import { CategoryManager } from "@/components/admin/products/category-manager"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "فئات المنتجات" }

export default async function CategoriesPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase
    .from("categories")
    .select("id, name, description, is_active, products(is_active)")
    .order("sort_order")
    .order("name")
    .throwOnError()

  return (
    <div className="max-w-2xl">
      <PageHeader title="الفئات" back={{ href: "/admin/products", label: "المنتجات" }} />
      <CategoryManager
        categories={data.map((category) => ({
          id: category.id,
          name: category.name,
          description: category.description,
          active: category.is_active,
          products: category.products.length,
          inStore: category.is_active && category.products.some((product) => product.is_active),
        }))}
      />
    </div>
  )
}
