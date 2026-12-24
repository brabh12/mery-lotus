"use server"

// Every admin order mutation. Each one re-checks the admin, validates its input, and refreshes
// the order screens. Totals, option snapshots and the audit log are the database's job.
import { randomUUID } from "node:crypto"
import { revalidatePath, updateTag } from "next/cache"
import type * as z from "zod"

import { requireAdmin } from "@/lib/auth/admin"
import { CATALOG_TAG } from "@/lib/catalog"
import type { Json, TablesUpdate } from "@/lib/database.types"
import { normalizePhoneDZ } from "@/lib/format"
import { paymentInstant, shopToday } from "@/lib/format-date"
import { isStale, toErrorCode, type ActionFailure, type ActionResult } from "@/lib/orders/errors"
import {
  amountsActionSchema,
  closeActionSchema,
  customerActionSchema,
  deliveryActionSchema,
  detailsActionSchema,
  itemActionSchema,
  newOrderSchema,
  paymentActionSchema,
  photoConfirmSchema,
  photoRequestSchema,
  removeItemActionSchema,
  removePaymentActionSchema,
  removePhotoActionSchema,
  statusActionSchema,
  type NewOrderInput,
} from "@/lib/orders/schemas"
import type { DeliveryFee } from "@/lib/orders/types"
import type { DeliveryType } from "@/lib/rpc-types"
import { isAllowedUploadType, UPLOAD_BUCKET, uploadExtension } from "@/lib/uploads"

type Client = Awaited<ReturnType<typeof requireAdmin>>["supabase"]

const fail = (error: ActionFailure["error"]): ActionFailure => ({ ok: false, error })
const done = { ok: true, data: null } as const

function databaseFailure(error: { message: string; code?: string }, what: string): ActionFailure {
  const code = toErrorCode(error)
  if (code === "unavailable" || code === "refused") console.error(`${what} failed`, error.code, error.message)
  return fail(code)
}

function refresh(orderId?: string) {
  revalidatePath("/admin/orders")
  if (orderId) revalidatePath(`/admin/orders/${orderId}`)
  revalidatePath("/admin")
}

async function orderAction<Input, Output extends { orderId: string }, Data>(
  schema: z.ZodType<Output, Input>,
  input: Input,
  work: (supabase: Client, data: Output) => Promise<ActionResult<Data>>,
  // Lines, cancelling and reopening move the ready pieces the store shows.
  { movesStock = false } = {}
): Promise<ActionResult<Data>> {
  // Outside the try: a redirect to sign-in must not be swallowed.
  const { supabase } = await requireAdmin()
  const parsed = schema.safeParse(input)
  if (!parsed.success) return fail("invalid")

  try {
    const result = await work(supabase, parsed.data)
    // A stale screen is refreshed too, so the owner sees what is really there.
    if (result.ok || isStale(result.error)) refresh(parsed.data.orderId)
    if (result.ok && movesStock) updateTag(CATALOG_TAG)
    return result
  } catch (error) {
    console.error("order action failed", error)
    return fail("unavailable")
  }
}

// The order as it is now, refusing edits to a delivered order that were not confirmed.
async function editableOrder(supabase: Client, orderId: string, confirmed: boolean) {
  const { data, error } = await supabase
    .from("orders")
    .select("status, subtotal, delivery_fee, discount, customer_id, customer_name, customer_phone")
    .eq("id", orderId)
    .maybeSingle()
  if (error) return databaseFailure(error, "order lookup")
  if (!data) return fail("ML_ORDER_NOT_FOUND")
  if (data.status === "delivered" && !confirmed) return fail("ML_CONFIRM_REQUIRED")
  return { ok: true as const, order: data }
}

async function updateOrder(
  supabase: Client,
  orderId: string,
  values: TablesUpdate<"orders">
): Promise<ActionResult> {
  const { data, error } = await supabase.from("orders").update(values).eq("id", orderId).select("id")
  if (error) return databaseFailure(error, "order update")
  return data.length ? done : fail("ML_ORDER_NOT_FOUND")
}

const emptyToNull = (value: string) => value || null

// The schema checked the date is a real day; a payment cannot be dated after today.
const receivedAt = (date: string) => (date > shopToday() ? null : paymentInstant(date))

// ---------------------------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------------------------
export async function changeStatus(input: z.input<typeof statusActionSchema>) {
  return orderAction(statusActionSchema, input, async (supabase, data) => {
    if (data.from === "delivered" && !data.confirmDelivered) return fail("ML_CONFIRM_REQUIRED")
    // Only if the status is still the one on screen.
    const updated = await supabase
      .from("orders")
      .update({ status: data.to })
      .eq("id", data.orderId)
      .eq("status", data.from)
      .select("id")
    if (updated.error) return databaseFailure(updated.error, "status update")
    return updated.data.length ? done : fail("ML_STATUS_CONFLICT")
  }, { movesStock: true })
}

export async function closeOrder(input: z.input<typeof closeActionSchema>) {
  return orderAction(closeActionSchema, input, async (supabase, data) => {
    let refund: Json | undefined
    if (data.refund) {
      const at = receivedAt(data.refund.date)
      if (!at) return fail("invalid")
      refund = {
        id: data.refund.id,
        amount: data.refund.amount,
        method: data.refund.method,
        received_at: at,
        note: emptyToNull(data.refund.note),
      }
    }
    const { error } = await supabase.rpc("admin_close_order", {
      p_order_id: data.orderId,
      p_status: data.to,
      p_expected_status: data.from,
      p_refund: refund,
      p_confirm_delivered: data.confirmDelivered,
    })
    return error ? databaseFailure(error, "admin_close_order") : done
  }, { movesStock: true })
}

// ---------------------------------------------------------------------------------------------
// Order fields
// ---------------------------------------------------------------------------------------------
export async function saveCustomer(input: z.input<typeof customerActionSchema>) {
  return orderAction(customerActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current

    const phone = normalizePhoneDZ(data.customer.phone)
    const instagram = emptyToNull(data.customer.instagram.replace(/^@+/, ""))
    const values: TablesUpdate<"orders"> = {
      customer_name: data.customer.name,
      customer_phone: phone,
      customer_instagram: instagram,
    }

    // Customers are keyed by phone: a new number moves the order to that customer.
    if (phone !== current.order.customer_phone) {
      const created = await supabase
        .from("customers")
        .upsert(
          { phone, name: data.customer.name, instagram },
          { onConflict: "phone", ignoreDuplicates: true }
        )
      if (created.error) return databaseFailure(created.error, "customer upsert")
      const customer = await supabase.from("customers").select("id").eq("phone", phone).single()
      if (customer.error) return databaseFailure(customer.error, "customer lookup")
      values.customer_id = customer.data.id
    }
    const saved = await updateOrder(supabase, data.orderId, values)

    // Same phone, corrected name: the customer record follows, unless it was named otherwise.
    const { customer_id, customer_name } = current.order
    if (saved.ok && !values.customer_id && customer_id && data.customer.name !== customer_name) {
      const renamed = await supabase
        .from("customers")
        .update({ name: data.customer.name })
        .eq("id", customer_id)
        .eq("name", customer_name)
      if (renamed.error) return databaseFailure(renamed.error, "customer rename")
    }
    return saved
  })
}

export async function saveDelivery(input: z.input<typeof deliveryActionSchema>) {
  return orderAction(deliveryActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const { delivery } = data

    if (current.order.discount > current.order.subtotal + delivery.delivery_fee) {
      return fail("ML_DISCOUNT_TOO_HIGH")
    }
    const commune = delivery.wilaya_code === null ? null : delivery.commune_id
    if (commune !== null) {
      const found = await supabase
        .from("communes")
        .select("id")
        .eq("id", commune)
        .eq("wilaya_code", delivery.wilaya_code!)
        .maybeSingle()
      if (found.error) return databaseFailure(found.error, "commune lookup")
      if (!found.data) return fail("ML_INVALID_DELIVERY")
    }

    return updateOrder(supabase, data.orderId, {
      wilaya_code: delivery.wilaya_code,
      commune_id: commune,
      delivery_type: delivery.delivery_type,
      delivery_company_id: delivery.delivery_company_id,
      address: emptyToNull(delivery.address),
      delivery_fee: delivery.delivery_fee,
      tracking_number: emptyToNull(delivery.tracking_number),
    })
  })
}

export async function saveAmounts(input: z.input<typeof amountsActionSchema>) {
  return orderAction(amountsActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const { subtotal, delivery_fee } = current.order
    if (data.amounts.discount > subtotal + delivery_fee) return fail("ML_DISCOUNT_TOO_HIGH")
    if (data.amounts.deposit_required > subtotal + delivery_fee - data.amounts.discount) {
      return fail("deposit_too_high")
    }
    return updateOrder(supabase, data.orderId, data.amounts)
  })
}

export async function saveDetails(input: z.input<typeof detailsActionSchema>) {
  return orderAction(detailsActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const { details } = data
    return updateOrder(supabase, data.orderId, {
      due_date: emptyToNull(details.due_date),
      is_wedding: details.is_wedding,
      event_date: details.is_wedding ? emptyToNull(details.event_date) : null,
      guest_count: details.is_wedding ? details.guest_count : null,
      theme_notes: details.is_wedding ? emptyToNull(details.theme_notes) : null,
      notes: emptyToNull(details.notes),
      internal_notes: emptyToNull(details.internal_notes),
    })
  })
}

// ---------------------------------------------------------------------------------------------
// Lines (the database checks the delivered confirmation in the same transaction)
// ---------------------------------------------------------------------------------------------
export async function saveItem(input: z.input<typeof itemActionSchema>) {
  return orderAction(itemActionSchema, input, async (supabase, data) => {
    const { error } = await supabase.rpc("admin_save_order_item", {
      p_order_id: data.orderId,
      p_item: data.item,
      p_confirm_delivered: data.confirmDelivered,
    })
    return error ? databaseFailure(error, "admin_save_order_item") : done
  }, { movesStock: true })
}

export async function removeItem(input: z.input<typeof removeItemActionSchema>) {
  return orderAction(removeItemActionSchema, input, async (supabase, data) => {
    const { error } = await supabase.rpc("admin_delete_order_item", {
      p_order_id: data.orderId,
      p_item_id: data.itemId,
      p_confirm_delivered: data.confirmDelivered,
    })
    return error ? databaseFailure(error, "admin_delete_order_item") : done
  }, { movesStock: true })
}

// ---------------------------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------------------------
export async function addPayment(input: z.input<typeof paymentActionSchema>) {
  return orderAction(paymentActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const { payment } = data
    const at = receivedAt(payment.date)
    if (!at) return fail("invalid")

    const { error } = await supabase.from("payments").insert({
      id: payment.id,
      order_id: data.orderId,
      kind: payment.kind,
      method: payment.method,
      amount: payment.amount,
      received_at: at,
      note: emptyToNull(payment.note),
    })
    // 23505: the browser chose the id, so this is a repeated submit of a payment already recorded.
    // A refund above what the order received is refused by order_payments_guard (ML_REFUND_TOO_HIGH).
    if (error && error.code !== "23505") return databaseFailure(error, "payment insert")
    return done
  })
}

export async function removePayment(input: z.input<typeof removePaymentActionSchema>) {
  return orderAction(removePaymentActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const { error } = await supabase
      .from("payments")
      .delete()
      .eq("id", data.paymentId)
      .eq("order_id", data.orderId)
    if (!error) return done
    // The database keeps refunds within what the order received (..._qa_hardening.sql).
    if (toErrorCode(error) === "ML_REFUND_TOO_HIGH") return fail("refunded_payment")
    return databaseFailure(error, "payment delete")
  })
}

// ---------------------------------------------------------------------------------------------
// Photos (private bucket): signed upload URL, direct upload, then the attachment row
// ---------------------------------------------------------------------------------------------
export async function requestPhotoUpload(input: z.input<typeof photoRequestSchema>) {
  return orderAction(photoRequestSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const extension = uploadExtension(data.type)
    // The widest list of the bucket: pictures and PDF.
    if (!extension || !isAllowedUploadType("deposit_receipt", data.type)) return fail("invalid")

    const path = `orders/${data.orderId}/${randomUUID()}.${extension}`
    const signed = await supabase.storage.from(UPLOAD_BUCKET).createSignedUploadUrl(path)
    if (signed.error) return databaseFailure(signed.error, "createSignedUploadUrl")
    return { ok: true, data: { path, url: signed.data.signedUrl } }
  })
}

export async function confirmPhotoUpload(input: z.input<typeof photoConfirmSchema>) {
  return orderAction(photoConfirmSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const folder = `orders/${data.orderId}`
    const name = data.path.slice(folder.length + 1)
    if (!data.path.startsWith(`${folder}/`) || !/^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(name)) {
      return fail("invalid")
    }
    const listed = await supabase.storage.from(UPLOAD_BUCKET).list(folder, { search: name })
    if (listed.error) return databaseFailure(listed.error, "storage list")
    if (!listed.data.some((file) => file.name === name)) return fail("upload")

    const { error } = await supabase
      .from("order_attachments")
      .upsert(
        { order_id: data.orderId, kind: data.kind, storage_path: data.path },
        { onConflict: "storage_path", ignoreDuplicates: true }
      )
    return error ? databaseFailure(error, "attachment insert") : done
  })
}

export async function removePhoto(input: z.input<typeof removePhotoActionSchema>) {
  return orderAction(removePhotoActionSchema, input, async (supabase, data) => {
    const current = await editableOrder(supabase, data.orderId, data.confirmDelivered)
    if (!current.ok) return current
    const removed = await supabase
      .from("order_attachments")
      .delete()
      .eq("id", data.attachmentId)
      .eq("order_id", data.orderId)
      .select("storage_path")
    if (removed.error) return databaseFailure(removed.error, "attachment delete")
    if (removed.data.length) {
      // The row is gone; a leftover file is invisible and only logged.
      const file = await supabase.storage
        .from(UPLOAD_BUCKET)
        .remove(removed.data.map((row) => row.storage_path))
      if (file.error) console.error("storage remove failed", file.error.message)
    }
    return done
  })
}

// ---------------------------------------------------------------------------------------------
// New order
// ---------------------------------------------------------------------------------------------
export async function createOrder(
  input: NewOrderInput
): Promise<ActionResult<{ id: string; ref: string }>> {
  const { supabase } = await requireAdmin()
  const parsed = newOrderSchema.safeParse(input)
  if (!parsed.success) return fail("invalid")
  const order = parsed.data

  try {
    const { data, error } = await supabase.rpc("admin_create_order", {
      payload: {
        ...order,
        customer: {
          name: order.customer.name,
          phone: normalizePhoneDZ(order.customer.phone),
          instagram: emptyToNull(order.customer.instagram.replace(/^@+/, "")),
        },
        delivery: {
          wilaya_code: order.delivery.wilaya_code,
          commune_id: order.delivery.wilaya_code === null ? null : order.delivery.commune_id,
          type: order.delivery.delivery_type,
          address: emptyToNull(order.delivery.address),
          company_id: order.delivery.delivery_company_id,
          fee: order.delivery.fee,
        },
      },
    })
    if (error) return databaseFailure(error, "admin_create_order")
    const created = data as { order_id: string; ref: string }
    refresh(created.order_id)
    updateTag(CATALOG_TAG) // it may have taken ready pieces
    return { ok: true, data: { id: created.order_id, ref: created.ref } }
  } catch (error) {
    console.error("createOrder failed", error)
    return fail("unavailable")
  }
}

// ---------------------------------------------------------------------------------------------
// Delivery fee suggestion (null: could not be read)
// ---------------------------------------------------------------------------------------------
export async function suggestDeliveryFee(
  wilayaCode: number,
  type: DeliveryType,
  companyId: string | null
): Promise<DeliveryFee | null> {
  const { supabase } = await requireAdmin()
  if (!Number.isInteger(wilayaCode) || wilayaCode < 1 || wilayaCode > 99) return null
  if (type !== "home" && type !== "office") return null
  if (companyId !== null && !/^[0-9a-f-]{36}$/i.test(companyId)) return null

  const { data, error } = await supabase.rpc("get_delivery_quote", {
    p_wilaya_code: wilayaCode,
    p_delivery_type: type,
    p_company_id: companyId ?? undefined,
  })
  if (error) {
    console.error("get_delivery_quote failed", error.message)
    return null
  }
  return { ...(data as unknown as DeliveryFee), type } as DeliveryFee
}
