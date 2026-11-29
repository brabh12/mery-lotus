import "server-only"

import type { AdminContext } from "@/lib/admin/action"

// Choices offered by the product form: categories, and option group names already in use.
export async function getProductFormData(supabase: AdminContext["supabase"]) {
  const [categories, options] = await Promise.all([
    supabase.from("categories").select("id, name, is_active").order("sort_order").order("name").throwOnError(),
    supabase.from("product_options").select("group_name").throwOnError(),
  ])
  return {
    categories: categories.data.map((category) => ({
      value: category.id,
      label: category.is_active ? category.name : `${category.name} (متوقفة)`,
    })),
    groupNames: [...new Set(options.data.map((option) => option.group_name))].sort(),
  }
}
