// Shapes of the JSON returned by the database RPCs (supabase/migrations). database.types.ts
// types them as `Json`; cast the result to these types at the call site, for example:
//   const { data } = await supabase.rpc("get_public_catalog")
//   const catalog = data as unknown as PublicCatalog
// Money is integer DZD. Dates are "YYYY-MM-DD" in Africa/Algiers.

import type { Enums } from "./database.types"

export type OrderStatus = Enums<"order_status">
export type DeliveryType = Enums<"delivery_type">
export type PaymentKind = Enums<"payment_kind">
export type PaymentMethod = Enums<"payment_method">

// ---------------------------------------------------------------------------------------------
// get_public_catalog()
// ---------------------------------------------------------------------------------------------
export type CatalogOption = {
  id: string
  group_name: string
  name: string
  price_delta: number // 0 for custom-quote products
}

// The running promotion with the lowest price for a product (task 16).
export type CatalogPromotion = {
  name: string
  kind: "percent" | "fixed_price"
  value: number // percent, or the price that replaces base_price (option deltas are added)
  ends_at: string | null // instant
}

export type CatalogProduct = {
  id: string
  code: number // /product/<code>
  category_id: string
  created_at: string // instant
  name: string
  description: string | null
  base_price: number | null // null for custom-quote products
  prep_days: number
  is_custom_quote: boolean
  is_wedding: boolean
  options: CatalogOption[]
  images: { path: string; alt: string | null }[] // paths in the product-images bucket
  promotion: CatalogPromotion | null // always null for custom-quote products
  stock_qty: number | null // ready pieces; null: always made to order
  backorder: boolean // stock too low: true = made to order, false = sold out
  is_bundle: boolean
  bundle_items: { product_id: string; code: number | null; name: string; qty: number }[] // code null: not on sale alone
  bundle_value: number | null // price of the contents bought one by one today; null unless above base_price
  rating: { average: number; count: number } | null // published reviews; one decimal
}

// Running now or starting within the hour: compare the instants with the clock before showing.
export type PublicAnnouncement = {
  id: string
  message: string
  href: string | null // path inside the site
  starts_at: string
  ends_at: string | null
}

export type PublicCatalog = {
  today: string
  next_promotion_at: string | null // start of the next scheduled promotion
  settings: {
    shop_name: string
    logo_path: string | null
    whatsapp_number: string | null
    orders_open: boolean
    closed_message: string | null
    deposit_percent: number
    deposit_min_subtotal: number
    deposit_always_wedding: boolean
    payment_info: string | null
    wedding_ready_days_before: number
    default_prep_days: number // ready date of a photo request
    catalog_visible: boolean // false: categories and products come back empty
    photo_requests_enabled: boolean
  } | null
  announcements: PublicAnnouncement[] // newest first, at most 5; sent even when the catalog is hidden
  categories: { id: string; code: number; name: string; description: string | null }[]
  products: CatalogProduct[]
  // Fees of the default offer, for display only (null = not offered). create_order recomputes.
  wilayas: { code: number; name: string; home_fee: number | null; office_fee: number | null }[]
}

// get_communes(p_wilaya_code)
export type Commune = { id: number; name: string }

// get_delivery_quote(p_wilaya_code, p_delivery_type, p_company_id?)
export type DeliveryQuote =
  | { available: true; company_id: string; company_name: string; fee: number }
  | { available: false; company_id: null; company_name: null; fee: null }

// ---------------------------------------------------------------------------------------------
// create_order(payload) — service role only. Any other key (prices, totals...) is ignored.
// ---------------------------------------------------------------------------------------------
export type CreateOrderPayload = {
  idempotency_key: string // 8..100 chars, one per form draft
  customer: { name: string; phone: string; instagram?: string | null }
  delivery: {
    wilaya_code: number
    commune_id?: number | null // required when the wilaya has communes in the DB
    type: DeliveryType
    address?: string | null // required for home delivery
    company_id?: string | null
  }
  notes?: string | null
  wedding?: { event_date: string; guest_count?: number | null; theme_notes?: string | null }
  // 1..30 lines (0..30 with a photo request), qty 1..1000
  items: { product_id: string; qty: number; option_ids?: string[] }[]
  photo_request?: { description: string } | null // 3..500 chars; photos are uploaded after
  coupon_code?: string | null
  // What the customer saw. Only compared: a different computed total raises ML_PRICE_CHANGED.
  expected_total?: number | null
}

export type CreateOrderResult = {
  order_id: string
  ref: string // ML-YYYY-NNNN
  status: OrderStatus // 'awaiting_deposit' when a deposit is due, otherwise 'new'
  is_quote: boolean
  subtotal: number // after promotions
  delivery_fee: number
  discount: number // coupon
  coupon_code: string | null
  total: number
  deposit_required: number
  due_date: string
  photo_request: boolean // the order carries a photo request (its photos may be uploaded)
  duplicate: boolean // true when the idempotency key was already used
}

// check_coupon(p_code, p_items, p_phone?) — service role only.
export type CouponErrorCode =
  | "ML_COUPON_INVALID"
  | "ML_COUPON_EXPIRED"
  | "ML_COUPON_USED_UP" // also: already used by this phone number
  | "ML_COUPON_MINIMUM"
  | "ML_COUPON_NOT_APPLICABLE" // every line is already reduced
  | "ML_COUPON_QUOTE"
export type CouponCheck =
  | {
      ok: true
      code: string
      kind: "percent" | "amount"
      value: number
      min_subtotal: number
      discount: number
    }
  | { ok: false; reason: CouponErrorCode; min_subtotal: number | null }

// ---------------------------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------------------------
// get_product_reviews(p_code)
export type PublicReview = {
  id: string
  rating: number
  body: string | null
  display_name: string
  created_at: string
}

// get_review_form(p_token) — service role only. null: unknown token or order not delivered.
export type ReviewForm = {
  ref: string
  first_name: string
  products: { product_id: string; name: string; image_path: string | null; reviewed: boolean }[]
}

// submit_review(payload) — service role only. Returns { status: "pending" }.
export type SubmitReviewPayload = {
  token: string
  product_id: string
  rating: number
  body?: string | null
  display_name: string
}

// ---------------------------------------------------------------------------------------------
// Workshops
// ---------------------------------------------------------------------------------------------
// get_public_workshop(p_id): null unless the workshop is active and open to online booking.
export type PublicWorkshop = {
  id: string
  title: string
  starts_at: string // instant
  ends_at: string | null
  place: string | null
  notes: string | null // shown to the public
  price_per_seat: number
  remaining_seats: number
  has_started: boolean
  max_seats: number // per phone number, through the public form
  shop_name: string | null
  whatsapp_number: string | null
}

// get_public_workshops()
export type PublicWorkshopCard = Pick<
  PublicWorkshop,
  "id" | "title" | "starts_at" | "ends_at" | "place" | "price_per_seat" | "remaining_seats"
>

// create_workshop_booking(payload) — service role only. Amounts are computed by the database.
export type CreateWorkshopBookingPayload = {
  idempotency_key: string // 8..100 chars, one per form
  workshop_id: string
  customer: { name: string; phone: string }
  seats: number
  notes?: string | null
}

export type CreateWorkshopBookingResult = {
  booking_id: string
  seats: number
  amount_due: number
  duplicate: boolean // true when the idempotency key was already used
}

// ---------------------------------------------------------------------------------------------
// Finance (admin only)
// ---------------------------------------------------------------------------------------------
export type FinanceSummary = {
  from: string
  to: string
  income: number // receipts - refunds in the period
  income_gross: number
  refunds: number
  payments_count: number
  expenses: number
  expenses_count: number
  net_profit: number
  margin_pct: number | null // one decimal; null when income is 0 or negative
  delivered_sales: number
  delivered_count: number
  outstanding: number // current snapshot, not tied to the period
  outstanding_count: number
  orders_created: number
  orders_by_status: Partial<Record<OrderStatus, number>> // orders created in the period
}

// pct: one decimal, sums to exactly 100 within a list; null when any amount is negative.
export type IncomeBySource = {
  source: "category" | "workshops" | "uncategorized"
  category_id: string | null
  name: string
  amount: number
  pct: number | null
}

export type FinanceBreakdown = {
  from: string
  to: string
  income: number
  expenses: number
  income_by_source: IncomeBySource[]
  income_by_method: { method: PaymentMethod; amount: number; pct: number | null }[]
  expenses_by_category: { category_id: string; name: string; amount: number; pct: number | null }[]
}

// finance_trend(p_months = 12, p_until = today): oldest month first.
export type FinanceTrend = { month: string; income: number; expenses: number; net_profit: number }[]

// ---------------------------------------------------------------------------------------------
// Errors raised by the RPCs: `raise exception 'ML_<CODE>'` -> PostgrestError.message
// ---------------------------------------------------------------------------------------------
export const DB_ERROR_CODES = [
  "ML_INVALID_PAYLOAD",
  "ML_SHOP_CLOSED",
  "ML_BLACKLISTED",
  "ML_INVALID_CUSTOMER",
  "ML_INVALID_PHONE",
  "ML_INVALID_DELIVERY",
  "ML_DELIVERY_UNAVAILABLE",
  "ML_INVALID_ITEMS",
  "ML_INVALID_QTY",
  "ML_PRODUCT_UNAVAILABLE",
  "ML_INVALID_OPTIONS",
  "ML_INVALID_EVENT_DATE",
  "ML_INVALID_RATE_LIMIT",
  "ML_INVALID_RANGE",
  "ML_IMMUTABLE_FIELD",
  "ML_FORBIDDEN",
  "ML_INTERNAL",
  // Photo requests and the catalog switch (..._photo_requests.sql)
  "ML_CATALOG_HIDDEN",
  "ML_PHOTO_REQUESTS_OFF",
  "ML_INVALID_PHOTO_REQUEST",
  // Storefront (..._storefront.sql)
  "ML_OUT_OF_STOCK",
  "ML_PRICE_CHANGED",
  "ML_COUPON_INVALID",
  "ML_COUPON_EXPIRED",
  "ML_COUPON_USED_UP",
  "ML_COUPON_MINIMUM",
  "ML_COUPON_NOT_APPLICABLE",
  "ML_COUPON_QUOTE",
  "ML_REVIEW_UNAVAILABLE",
  "ML_INVALID_BUNDLE",
  // Workshops (..._workshops.sql)
  "ML_WORKSHOP_UNAVAILABLE",
  "ML_WORKSHOP_FULL",
  "ML_SEAT_LIMIT",
  "ML_INVALID_SEATS",
  "ML_SEATS_BELOW_BOOKED",
  "ML_WORKSHOP_HAS_BOOKINGS",
  "ML_REFUND_TOO_HIGH",
] as const

export type DbErrorCode = (typeof DB_ERROR_CODES)[number]

export function dbErrorCode(error: { message?: string } | null | undefined): DbErrorCode | null {
  const message = error?.message
  return DB_ERROR_CODES.find((code) => code === message) ?? null
}
