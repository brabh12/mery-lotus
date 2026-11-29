import "server-only"

import type { AdminContext } from "@/lib/admin/action"

type SortableTable =
  | "categories"
  | "products"
  | "product_images"
  | "delivery_companies"
  | "message_templates"
  | "expense_categories"

// Stores the order shown on screen: ids[0] gets 10, ids[1] gets 20, and so on.
export async function saveSortOrder(
  supabase: AdminContext["supabase"],
  table: SortableTable,
  ids: string[]
) {
  await Promise.all(
    ids.map((id, index) =>
      supabase
        // Every table in the union has `id` and `sort_order`; one name satisfies the types.
        .from(table as "categories")
        .update({ sort_order: (index + 1) * 10 })
        .eq("id", id)
        .throwOnError()
    )
  )
}

// Position for a new row at the end of its list (optionally within one parent).
export async function nextSortOrder(
  supabase: AdminContext["supabase"],
  table: SortableTable,
  within?: { column: "category_id" | "product_id"; value: string }
): Promise<number> {
  let query = supabase.from(table as "products").select("sort_order")
  if (within) query = query.eq(within.column as "category_id", within.value)
  const { data } = await query.order("sort_order", { ascending: false }).limit(1).throwOnError()
  return (data[0]?.sort_order ?? 0) + 10
}
