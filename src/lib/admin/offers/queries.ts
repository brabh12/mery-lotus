// Everything the offers screen shows. Runs with the signed-in admin's client (RLS applies).
import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import { sortOffers } from "@/lib/admin/offers/state"
import type { OfferTargets } from "@/lib/admin/offers/types"
import { shownName } from "@/lib/admin/placeholder"

type Client = AdminContext["supabase"]

export const OFFER_LIMIT = 50 // per list, newest first

export async function loadOfferTargets(supabase: Client): Promise<OfferTargets> {
  const [categories, products, workshops] = await Promise.all([
    supabase.from("categories").select("id, name, is_active").order("sort_order").order("name").throwOnError(),
    supabase
      .from("products")
      .select("id, name, category_id, base_price, is_custom_quote, is_bundle, is_wedding, is_active, created_at")
      .order("sort_order")
      .order("name")
      .throwOnError(),
    supabase
      .from("workshops")
      .select("id, title")
      .eq("is_active", true)
      .eq("is_public", true)
      .gt("starts_at", new Date().toISOString())
      .order("starts_at")
      .throwOnError(),
  ])
  return {
    categories: categories.data.map((row) => ({ ...row, name: shownName(row.name) })),
    products: products.data.map((row) => ({ ...row, name: shownName(row.name) })),
    workshops: workshops.data,
  }
}

export async function loadOffers(supabase: Client) {
  const [announcements, promotions, coupons, targets] = await Promise.all([
    supabase.from("announcements").select("*").order("starts_at", { ascending: false }).limit(OFFER_LIMIT).throwOnError(),
    supabase
      .from("promotions")
      .select("*, promotion_products(product_id)")
      .order("starts_at", { ascending: false })
      .limit(OFFER_LIMIT)
      .throwOnError(),
    // A cancelled order gives its use of the code back.
    supabase
      .from("coupons")
      .select("*, orders(count)")
      .neq("orders.status", "cancelled")
      .order("starts_at", { ascending: false })
      .limit(OFFER_LIMIT)
      .throwOnError(),
    loadOfferTargets(supabase),
  ])
  const now = Date.now()
  return {
    announcements: sortOffers(announcements.data, now),
    promotions: sortOffers(
      promotions.data.map(({ promotion_products, ...promotion }) => ({
        ...promotion,
        product_ids: promotion_products.map((row) => row.product_id),
      })),
      now
    ),
    coupons: sortOffers(
      coupons.data.map(({ orders, ...coupon }) => ({ ...coupon, uses: orders[0]?.count ?? 0 })),
      now
    ),
    targets,
  }
}

export type OffersData = Awaited<ReturnType<typeof loadOffers>>
