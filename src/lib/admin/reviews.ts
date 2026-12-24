// Customer reviews for the admin screens. Runs with the signed-in admin's client (RLS applies).
import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import { shownName } from "@/lib/admin/placeholder"
import type { ReviewStatus } from "@/lib/schemas/offers"

type Client = AdminContext["supabase"]

export const REVIEW_LIMIT = 50

export async function countPendingReviews(supabase: Client): Promise<number> {
  const { count } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .throwOnError()
  return count ?? 0
}

export async function loadReviews(supabase: Client, status: ReviewStatus) {
  const { data } = await supabase
    .from("reviews")
    .select("id, rating, body, display_name, status, created_at, products(name), orders(id, ref, customer_name)")
    .eq("status", status)
    // The oldest waits longest; decided ones show the latest first.
    .order("created_at", { ascending: status === "pending" })
    .limit(REVIEW_LIMIT)
    .throwOnError()
  return data.map(({ products, orders, ...review }) => ({
    ...review,
    product: shownName(products.name),
    // Not "ref": React reads a prop of that name as its own.
    order: { id: orders.id, reference: orders.ref, customer: orders.customer_name },
  }))
}

export type AdminReview = Awaited<ReturnType<typeof loadReviews>>[number]
