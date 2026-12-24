import type { Metadata } from "next"
import Link from "next/link"

import { EmptyState } from "@/components/admin/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { ProductForm } from "@/components/admin/products/product-form"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { getProductFormData } from "@/lib/admin/product-form-data"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "منتج جديد" }

export default async function NewProductPage() {
  const { supabase } = await requireAdmin()
  const [{ categories, groupNames, components }, settings] = await Promise.all([
    getProductFormData(supabase),
    supabase.from("settings").select("default_prep_days").single().throwOnError(),
  ])

  return (
    <div className="max-w-2xl">
      <PageHeader title="منتج جديد" back={{ href: "/admin/products", label: "المنتجات" }} />
      {categories.length === 0 ? (
        <EmptyState
          title="أضيفي فئة أولاً"
          description="كل منتج ينتمي إلى فئة."
          action={
            <Button asChild className={primaryButton}>
              <Link href="/admin/products/categories">الفئات</Link>
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-4 text-muted-foreground">تضيفين الصور بعد حفظ المنتج.</p>
          <ProductForm
            categories={categories}
            groupNames={groupNames}
            components={components}
            defaults={{
              id: null,
              name: "",
              category_id: "",
              description: "",
              is_custom_quote: false,
              base_price: "",
              prep_days: String(settings.data.default_prep_days),
              is_wedding: false,
              is_active: true,
              internal_notes: "",
              option_groups: [],
              has_stock: false,
              stock_qty: "",
              stock_was: null,
              backorder: true,
              is_bundle: false,
              bundle_items: [],
            }}
          />
        </>
      )}
    </div>
  )
}
