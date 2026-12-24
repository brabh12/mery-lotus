"use server"

import { adminAction } from "@/lib/admin/action"
import { reviewStatusSchema } from "@/lib/schemas/offers"

// Under CATALOG_SECTIONS (lib/admin/action.ts): the store shows published reviews and averages.
export async function setReviewStatus(input: unknown) {
  return adminAction(
    reviewStatusSchema,
    input,
    async ({ id, status }, { supabase }) => {
      await supabase.from("reviews").update({ status }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate: ["/admin/reviews", "/admin/more", "/admin"] }
  )
}
