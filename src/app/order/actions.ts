"use server"

import { randomUUID } from "node:crypto"
import { revalidateTag } from "next/cache"
import { cookies } from "next/headers"

import { allowAll, clientIp, ipRateKey } from "@/lib/anti-abuse"
import { CATALOG_TAG, getPublicCatalog, type CachedCatalog } from "@/lib/catalog"
import { normalizePhoneDZ } from "@/lib/format"
import { LAST_ORDER_COOKIE } from "@/lib/order/last-order-summary"
import {
  dbErrorCode,
  type Commune,
  type CouponCheck,
  type CreateOrderResult,
  type DbErrorCode,
  type DeliveryQuote,
  type DeliveryType,
} from "@/lib/rpc-types"
import {
  confirmUploadsSchema,
  couponCheckSchema,
  submitOrderSchema,
  toCreateOrderPayload,
  type ConfirmUploadsInput,
  type CouponCheckInput,
  type SubmitOrderInput,
  type UploadRequest,
} from "@/lib/schemas/order"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import type { Json } from "@/lib/database.types"
import {
  isAllowedUploadType,
  MAX_UPLOADS_PER_ORDER,
  UPLOAD_BUCKET,
  UPLOAD_LIMITS,
  uploadExtension,
  type UploadKind,
} from "@/lib/uploads"

export type SubmitFailure =
  | Exclude<DbErrorCode, "ML_BLACKLISTED"> // sent as "rejected": a blacklist is private
  | "invalid" // the browser schema should have caught it
  | "rejected" // honeypot or blacklist
  | "rate_limited"
  | "unavailable" // configuration or network

// index: position of the file in the request's `uploads`, so the browser sends the right one.
export type UploadTarget = { index: number; kind: UploadKind; path: string; url: string }

export type SubmitResult =
  | { ok: true; ref: string; duplicate: boolean; uploads: UploadTarget[] }
  // line: index in `items`, when known. catalog: the real prices and stock, when hers are old.
  | { ok: false; reason: SubmitFailure; line?: number; catalog?: CachedCatalog }

// The page she ordered from is out of date: renew the cached catalog, and send the current one with
// the refusal. A promotion starts and ends by the clock, which no tag announces.
const STALE_PAGE = new Set<DbErrorCode>([
  "ML_PRICE_CHANGED",
  "ML_OUT_OF_STOCK",
  "ML_PRODUCT_UNAVAILABLE",
  "ML_INVALID_OPTIONS",
  "ML_CATALOG_HIDDEN",
  "ML_PHOTO_REQUESTS_OFF",
  "ML_DELIVERY_UNAVAILABLE",
  "ML_SHOP_CLOSED",
])

// Mobile carriers share one address between many phones (carrier-grade NAT), so the per-IP
// limits are loose; the per-phone limit, the honeypot and the database checks do the rest.
const ORDERS_PER_IP_HOUR = 10
const ORDERS_PER_IP_DAY = 30
// A refused attempt counts too, so leave room for a customer who fixes her form, or reads
// a new price, and resends.
const ORDERS_PER_PHONE_HOUR = 8
// Against guessing codes. Loose: every cart change checks the code again, and a refusal here would
// stop real customers behind a shared address.
const COUPONS_PER_IP_HOUR = 200
const COUPONS_PER_IP_DAY = 1000

export async function submitOrder(input: SubmitOrderInput): Promise<SubmitResult> {
  const parsed = submitOrderSchema.safeParse(input)
  if (!parsed.success) return { ok: false, reason: "invalid" }
  const order = parsed.data

  if (order.honeypot !== "") return { ok: false, reason: "rejected" }

  try {
    const ip = await clientIp()

    const phone = normalizePhoneDZ(order.customer.phone)
    const allowed = await allowAll([
      { key: ipRateKey("order", ip), max: ORDERS_PER_IP_HOUR, window: "1 hour" },
      { key: ipRateKey("order:day", ip), max: ORDERS_PER_IP_DAY, window: "24 hours" },
      { key: `order:phone:${phone}`, max: ORDERS_PER_PHONE_HOUR, window: "1 hour" },
    ])
    if (!allowed) return { ok: false, reason: "rate_limited" }

    const admin = createAdminClient()
    const { data, error } = await admin.rpc("create_order", {
      payload: toCreateOrderPayload(order) as unknown as Json,
    })
    if (error) {
      const code = dbErrorCode(error)
      if (!code) throw error
      // A coupon is also refused when a discount she has not seen started on her products.
      const stale = STALE_PAGE.has(code) || code.startsWith("ML_COUPON_")
      // Not updateTag: it sends the whole page back with the answer, and the form can then restart
      // from its draft, losing the message that explains the refusal.
      if (stale) revalidateTag(CATALOG_TAG, "max")
      const catalog = stale ? await getPublicCatalog() : null
      const item = /^item (\d+)/.exec(error.details ?? "")
      return {
        ok: false,
        reason: code === "ML_BLACKLISTED" ? "rejected" : code,
        ...(item ? { line: Number(item[1]) - 1 } : {}),
        ...(catalog ? { catalog } : {}),
      }
    }
    const result = data as unknown as CreateOrderResult

    // Lets the success page show this order's summary to this browser only.
    const store = await cookies()
    store.set(LAST_ORDER_COOKIE, result.order_id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/order",
      maxAge: 60 * 60 * 24 * 7,
    })

    // The order may have taken ready pieces. "max" refreshes the store in the background and
    // leaves this page alone while it uploads the files.
    if (!result.duplicate) revalidateTag(CATALOG_TAG, "max")

    return {
      ok: true,
      ref: result.ref,
      duplicate: result.duplicate,
      uploads: await signUploads(result, order.uploads),
    }
  } catch (error) {
    console.error("submitOrder failed", error)
    return { ok: false, reason: "unavailable" }
  }
}

export type CouponResult =
  | CouponCheck
  | { ok: false; reason: "rate_limited" | "unavailable"; min_subtotal: null }

// What a code takes off this cart. A preview: create_order checks the code again, and it alone
// applies the once-per-phone rule, so this cannot tell whether someone else's phone used a code.
export async function checkCoupon(input: CouponCheckInput): Promise<CouponResult> {
  const parsed = couponCheckSchema.safeParse(input)
  if (!parsed.success) return { ok: false, reason: "unavailable", min_subtotal: null }
  const { code, items } = parsed.data

  try {
    const ip = await clientIp()
    const allowed = await allowAll([
      { key: ipRateKey("coupon", ip), max: COUPONS_PER_IP_HOUR, window: "1 hour" },
      { key: ipRateKey("coupon:day", ip), max: COUPONS_PER_IP_DAY, window: "24 hours" },
    ])
    if (!allowed) return { ok: false, reason: "rate_limited", min_subtotal: null }

    const { data, error } = await createAdminClient().rpc("check_coupon", {
      p_code: code,
      p_items: items,
    })
    if (error) throw error
    return data as unknown as CouponCheck
  } catch (error) {
    console.error("check_coupon failed", error)
    return { ok: false, reason: "unavailable", min_subtotal: null }
  }
}

// Signed upload URLs for the files the browser announced. The order already exists, so a
// failure here only loses the upload: the success page then asks for it on WhatsApp.
// Each kind has a quota per order (UPLOAD_LIMITS), counted against the files already attached
// and the files already in the order's folder, so a repeated submit cannot collect more.
async function signUploads(
  order: CreateOrderResult,
  requests: UploadRequest[]
): Promise<UploadTarget[]> {
  if (requests.length === 0) return []
  const admin = createAdminClient()
  const folder = `orders/${order.order_id}`
  const [attached, listed] = await Promise.all([
    admin.from("order_attachments").select("kind").eq("order_id", order.order_id),
    admin.storage.from(UPLOAD_BUCKET).list(folder),
  ])
  if (attached.error || listed.error) {
    console.error("upload quota lookup failed", attached.error ?? listed.error)
    return []
  }

  const used = new Map<string, number>()
  for (const row of attached.data) used.set(row.kind, (used.get(row.kind) ?? 0) + 1)
  let room = MAX_UPLOADS_PER_ORDER - listed.data.length

  const targets: UploadTarget[] = []
  for (const [index, request] of requests.entries()) {
    if (room <= 0) break
    const extension = uploadExtension(request.type)
    if (!extension || !isAllowedUploadType(request.kind, request.type)) continue
    // Photos only for an order that really carries a photo request.
    if (request.kind === "request_photo" && !order.photo_request) continue
    if ((used.get(request.kind) ?? 0) >= UPLOAD_LIMITS[request.kind]) continue

    const path = `${folder}/${randomUUID()}.${extension}`
    const signed = await admin.storage.from(UPLOAD_BUCKET).createSignedUploadUrl(path)
    if (signed.error) {
      console.error("createSignedUploadUrl failed", signed.error)
      continue
    }
    used.set(request.kind, (used.get(request.kind) ?? 0) + 1)
    room -= 1
    targets.push({ index, kind: request.kind, path, url: signed.data.signedUrl })
  }
  return targets
}

// Records files that really reached storage. The idempotency key proves that the caller is the
// browser that created the order. Returns the kind of each of its files now attached.
export async function confirmUploads(input: ConfirmUploadsInput): Promise<UploadKind[]> {
  const parsed = confirmUploadsSchema.safeParse(input)
  if (!parsed.success) return []

  try {
    const admin = createAdminClient()
    const { data: order, error } = await admin
      .from("orders")
      .select("id")
      .eq("idempotency_key", parsed.data.idempotency_key)
      .maybeSingle()
    if (error) throw error
    if (!order) return []

    const folder = `orders/${order.id}`
    const listed = await admin.storage.from(UPLOAD_BUCKET).list(folder)
    if (listed.error) throw listed.error
    const stored = new Set(listed.data.map((file) => `${folder}/${file.name}`))

    const attached = await admin
      .from("order_attachments")
      .select("kind, storage_path")
      .eq("order_id", order.id)
    if (attached.error) throw attached.error
    const known = new Set(attached.data.map((row) => row.storage_path))
    const used = new Map<string, number>()
    for (const row of attached.data) used.set(row.kind, (used.get(row.kind) ?? 0) + 1)

    // Already recorded files count as attached; new ones only within their kind's quota.
    const kinds: UploadKind[] = []
    const rows: { order_id: string; kind: UploadKind; storage_path: string }[] = []
    for (const upload of parsed.data.uploads) {
      if (!stored.has(upload.path)) continue
      if (known.has(upload.path)) {
        kinds.push(upload.kind)
        continue
      }
      if ((used.get(upload.kind) ?? 0) >= UPLOAD_LIMITS[upload.kind]) continue
      used.set(upload.kind, (used.get(upload.kind) ?? 0) + 1)
      known.add(upload.path)
      rows.push({ order_id: order.id, kind: upload.kind, storage_path: upload.path })
      kinds.push(upload.kind)
    }
    if (rows.length === 0) return kinds

    const saved = await admin
      .from("order_attachments")
      .upsert(rows, { onConflict: "storage_path", ignoreDuplicates: true })
    if (saved.error) throw saved.error
    return kinds
  } catch (error) {
    console.error("confirmUploads failed", error)
    return []
  }
}

// null: the list could not be loaded (the form offers a retry).
export async function fetchCommunes(wilayaCode: number): Promise<Commune[] | null> {
  if (!Number.isInteger(wilayaCode) || wilayaCode < 1 || wilayaCode > 99) return null
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("get_communes", { p_wilaya_code: wilayaCode })
    if (error) throw error
    return data as unknown as Commune[]
  } catch (error) {
    console.error("get_communes failed", error)
    return null
  }
}

// Current fee for the summary step (a saved draft can be older than the rates).
export async function fetchDeliveryQuote(
  wilayaCode: number,
  type: DeliveryType
): Promise<DeliveryQuote | null> {
  if (!Number.isInteger(wilayaCode) || wilayaCode < 1 || wilayaCode > 99) return null
  if (type !== "home" && type !== "office") return null
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("get_delivery_quote", {
      p_wilaya_code: wilayaCode,
      p_delivery_type: type,
    })
    if (error) throw error
    return data as unknown as DeliveryQuote
  } catch (error) {
    console.error("get_delivery_quote failed", error)
    return null
  }
}
