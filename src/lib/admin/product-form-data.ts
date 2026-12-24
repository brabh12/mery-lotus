import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import type { OfferProduct } from "@/lib/admin/offers/types"
import { shownName } from "@/lib/admin/placeholder"

// Choices offered by the product form: categories, and option group names already in use.
export async function getProductFormData(supabase: AdminContext["supabase"]) {
  const [categories, options, products] = await Promise.all([
    supabase.from("categories").select("id, name, is_active").order("sort_order").order("name").throwOnError(),
    supabase.from("product_options").select("group_name").throwOnError(),
    supabase
      .from("products")
      .select("id, name, category_id, base_price, is_custom_quote, is_bundle, is_wedding, is_active, created_at")
      .order("sort_order")
      .order("name")
      .throwOnError(),
  ])
  return {
    categories: categories.data.map((category) => ({
      value: category.id,
      label: category.is_active ? category.name : `${category.name} (متوقفة)`,
    })),
    // What a bundle may hold: never another bundle or a custom order.
    components: {
      products: products.data
        .filter((product) => !product.is_bundle && !product.is_custom_quote)
        .map((product): OfferProduct => ({ ...product, name: shownName(product.name) })),
      categories: categories.data,
    },
    groupNames: [...new Set(options.data.map((option) => option.group_name))].sort(),
  }
}
