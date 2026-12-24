import type { OfferState } from "@/lib/admin/offers/state"
import type { Tables } from "@/lib/database.types"

export type OfferProduct = {
  id: string
  name: string
  category_id: string
  base_price: number
  is_custom_quote: boolean
  is_bundle: boolean
  is_wedding: boolean
  is_active: boolean
  created_at: string
}
export type OfferCategory = { id: string; name: string; is_active: boolean }
export type OfferTargets = {
  categories: OfferCategory[]
  products: OfferProduct[]
  workshops: { id: string; title: string }[]
}

export type Announcement = Tables<"announcements"> & { state: OfferState }
export type Promotion = Tables<"promotions"> & { state: OfferState; product_ids: string[] }
export type Coupon = Tables<"coupons"> & { state: OfferState; uses: number }

export const OFFER_TABS = ["announcements", "discounts", "coupons"] as const
export type OfferTab = (typeof OFFER_TABS)[number]
