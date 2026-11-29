"use server"

import { randomUUID } from "node:crypto"
import { cookies } from "next/headers"

import { allowAll, clientIp, ipRateKey } from "@/lib/anti-abuse"
import { normalizePhoneDZ } from "@/lib/format"
import { LAST_ORDER_COOKIE } from "@/lib/order/last-order-summary"
import {
  dbErrorCode,
  type Commune,
  type CreateOrderResult,
  type DbErrorCode,
  type DeliveryQuote,
  type DeliveryType,
} from "@/lib/rpc-types"
import {
  confirmUploadsSchema,
  submitOrderSchema,
  toCreateOrderPayload,
  type ConfirmUploadsInput,
  type SubmitOrderInput,
  type UploadRequest,
} from "@/lib/schemas/order"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import type { Json } from "@/lib/database.types"
import { isAllowedUploadType, UPLOAD_BUCKET, uploadExtension, type UploadKind } from "@/lib/uploads"

export type SubmitFailure =
  | Exclude<DbErrorCode, "ML_BLACKLISTED"> // sent as "rejected": a blacklist is private
  | "invalid" // the browser schema should have caught it
  | "rejected" // honeypot or blacklist
  | "rate_limited"
  | "unavailable" // configuration or network

export type UploadTarget = { kind: UploadKind; path: string; url: string }

export type SubmitResult =
  | { ok: true; ref: string; uploads: UploadTarget[] }
  | { ok: false; reason: SubmitFailure }

// Mobile carriers share one address between many phones (carrier-grade NAT), so the per-IP
// limits are loose; the per-phone limit, the honeypot and the database checks do the rest.
const ORDERS_PER_IP_HOUR = 10
const ORDERS_PER_IP_DAY = 30
// A refused attempt counts too, so leave room for a customer who fixes her form and resends.
const ORDERS_PER_PHONE_HOUR = 5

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
      if (code) return { ok: false, reason: code === "ML_BLACKLISTED" ? "rejected" : code }
      throw error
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

    return { ok: true, ref: result.ref, uploads: await signUploads(result, order.uploads) }
  } catch (error) {
    console.error("submitOrder failed", error)
    return { ok: false, reason: "unavailable" }
  }
}

// Signed upload URLs for the files the browser announced. The order already exists, so a
// failure here only loses the upload: the success page then asks for it on WhatsApp.
async function signUploads(
  order: CreateOrderResult,
  requests: UploadRequest[]
): Promise<UploadTarget[]> {
  if (requests.length === 0) return []
  const admin = createAdminClient()
  // A repeated submit must not collect a second file of a kind already received.
  const { data: existing, error } = await admin
    .from("order_attachments")
    .select("kind")
    .eq("order_id", order.order_id)
  if (error) {
    console.error("order_attachments lookup failed", error)
    return []
  }

  const targets: UploadTarget[] = []
  for (const request of requests) {
    const extension = uploadExtension(request.type)
    if (!extension || !isAllowedUploadType(request.kind, request.type)) continue
    if (existing.some((row) => row.kind === request.kind)) continue

    const path = `orders/${order.order_id}/${randomUUID()}.${extension}`
    const signed = await admin.storage.from(UPLOAD_BUCKET).createSignedUploadUrl(path)
    if (signed.error) {
      console.error("createSignedUploadUrl failed", signed.error)
      continue
    }
    targets.push({ kind: request.kind, path, url: signed.data.signedUrl })
  }
  return targets
}

// Records files that really reached storage. The idempotency key proves that the caller is the
// browser that created the order. Returns the kinds now attached.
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

    const rows = parsed.data.uploads
      .filter((upload) => stored.has(upload.path))
      .map((upload) => ({ order_id: order.id, kind: upload.kind, storage_path: upload.path }))
    if (rows.length === 0) return []

    const saved = await admin
      .from("order_attachments")
      .upsert(rows, { onConflict: "storage_path", ignoreDuplicates: true })
    if (saved.error) throw saved.error
    return rows.map((row) => row.kind)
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
