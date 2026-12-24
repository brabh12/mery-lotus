import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { PageHeader } from "@/components/admin/page-header"
import { DeleteProduct } from "@/components/admin/products/delete-product"
import { ImageManager } from "@/components/admin/products/image-manager"
import { ProductForm } from "@/components/admin/products/product-form"
import { ProductLink } from "@/components/admin/products/product-link"
import { shownName } from "@/lib/admin/placeholder"
import { getProductFormData } from "@/lib/admin/product-form-data"
import { requireAdmin } from "@/lib/auth/admin"
import { clientText } from "@/lib/client-text"
import type { ProductValues } from "@/lib/schemas/catalog"
import { isUuid } from "@/lib/utils"

export const metadata: Metadata = { title: "تعديل المنتج" }

export default async function ProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!isUuid(id)) notFound()

  const [{ data: product }, formData] = await Promise.all([
    supabase
      .from("products")
      .select(
        "*, product_options(*), product_images(id, storage_path, sort_order, created_at), bundle_items!bundle_items_bundle_id_fkey(product_id, qty, sort_order)"
      )
      .eq("id", id)
      .maybeSingle()
      .throwOnError(),
    getProductFormData(supabase),
  ])
  if (!product) notFound()

  // The form edits options as groups; groups keep the order of their first option.
  const groups: ProductValues["option_groups"] = []
  for (const option of product.product_options.toSorted(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "ar")
  )) {
    let group = groups.find((candidate) => candidate.name === option.group_name)
    if (!group) groups.push((group = { name: option.group_name, options: [] }))
    group.options.push({
      option_id: option.id,
      name: option.name,
      price_delta: option.price_delta ? String(option.price_delta) : "",
      is_active: option.is_active,
    })
  }

  const defaults: ProductValues = {
    id: product.id,
    name: product.name,
    category_id: product.category_id,
    description: clientText(product.description) ?? "", // seed placeholders start empty
    is_custom_quote: product.is_custom_quote,
    base_price: product.base_price ? String(product.base_price) : "",
    prep_days: String(product.prep_days),
    is_wedding: product.is_wedding,
    is_active: product.is_active,
    internal_notes: product.internal_notes ?? "",
    option_groups: groups,
    has_stock: product.stock_qty !== null,
    stock_qty: product.stock_qty === null ? "" : String(product.stock_qty),
    stock_was: product.stock_qty,
    backorder: product.backorder,
    is_bundle: product.is_bundle,
    bundle_items: product.bundle_items
      .toSorted((a, b) => a.sort_order - b.sort_order)
      .map((item) => ({ product_id: item.product_id, qty: String(item.qty) })),
  }

  const images = product.product_images
    .toSorted((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at))
    .map((image) => ({ id: image.id, path: image.storage_path }))
  const name = shownName(product.name)

  return (
    <div key={product.id} className="max-w-2xl">
      <PageHeader title={name} back={{ href: "/admin/products", label: "المنتجات" }} />
      <div className="mb-8">
        <ImageManager productId={product.id} images={images} />
      </div>
      <ProductLink code={product.code} visible={product.is_active} />
      {/* Keyed by the stored values: a save brings the form back fresh, a photo change does not. */}
      <ProductForm
        key={JSON.stringify(defaults)}
        defaults={defaults}
        categories={formData.categories}
        groupNames={formData.groupNames}
        components={formData.components}
      />
      <div className="mt-12 border-t pt-4">
        <DeleteProduct id={product.id} name={name} />
      </div>
    </div>
  )
}
