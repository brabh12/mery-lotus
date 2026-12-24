import { Plus, Tags } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { EmptyState } from "@/components/admin/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { ProductList, type ProductGroup } from "@/components/admin/products/product-list"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/auth/admin"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "المنتجات" }

export default async function ProductsPage() {
  const { supabase } = await requireAdmin()
  const [categories, products] = await Promise.all([
    supabase.from("categories").select("id, name, is_active").order("sort_order").order("name").throwOnError(),
    supabase
      .from("products")
      .select(
        "id, name, category_id, base_price, prep_days, is_active, is_custom_quote, is_wedding, stock_qty, is_bundle, product_images(storage_path, sort_order, created_at)"
      )
      .order("sort_order")
      .order("name")
      .throwOnError(),
  ])

  const groups: ProductGroup[] = categories.data
    .map((category) => ({
      id: category.id,
      name: category.name,
      active: category.is_active,
      products: products.data
        .filter((product) => product.category_id === category.id)
        .map((product) => ({
          id: product.id,
          name: product.name,
          price: product.is_custom_quote ? null : product.base_price,
          prepDays: product.prep_days,
          active: product.is_active,
          wedding: product.is_wedding,
          bundle: product.is_bundle,
          stock: product.stock_qty,
          cover:
            product.product_images.toSorted(
              (a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)
            )[0]?.storage_path ?? null,
        })),
    }))
    .filter((group) => group.products.length > 0)

  const hasCategories = categories.data.length > 0
  const addHref = hasCategories ? "/admin/products/new" : "/admin/products/categories"
  const addLabel = hasCategories ? "إضافة منتج" : "إضافة فئة أولاً"
  const add = (
    <Button asChild className={cn(primaryButton, "gap-2")}>
      <Link href={addHref}>
        <Plus className="size-5" strokeWidth={1.75} aria-hidden />
        {addLabel}
      </Link>
    </Button>
  )

  return (
    <div className="max-w-2xl">
      <PageHeader title="المنتجات" back={{ href: "/admin/more", label: "المزيد" }} />
      {groups.length === 0 ? (
        <EmptyState
          title="لا توجد منتجات بعد"
          description={hasCategories ? "أضيفي أول منتج ليظهر في المتجر." : "تحتاج المنتجات إلى فئة واحدة على الأقل."}
          action={add}
        />
      ) : null}
      <div className="mb-4 flex flex-wrap gap-2 empty:hidden">
        {groups.length > 0 ? add : null}
        {hasCategories ? (
          <Button asChild variant="outline" className={cn(outlineButton, "gap-2", groups.length === 0 && "mt-4")}>
            <Link href="/admin/products/categories">
              <Tags className="size-5" strokeWidth={1.75} aria-hidden />
              الفئات
            </Link>
          </Button>
        ) : null}
      </div>
      {groups.length > 0 ? <ProductList groups={groups} /> : null}
    </div>
  )
}
