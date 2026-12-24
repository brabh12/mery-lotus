import "server-only"

import { cookies } from "next/headers"

import { createAdminClient } from "@/lib/supabase/admin"
import { isUuid } from "@/lib/utils"

// Cookie holding the id (an unguessable UUID) of the order this browser just sent. The
// reference alone is sequential, so it never unlocks a summary on its own.
export const LAST_ORDER_COOKIE = "ml_order"

// The order this browser just sent, if it matches the reference in the address. Reads only
// what the success page shows: no name, phone or address.
export async function getLastOrderSummary(ref: string) {
  const id = (await cookies()).get(LAST_ORDER_COOKIE)?.value
  if (!id || !isUuid(id)) return null

  try {
    const admin = createAdminClient()
    const order = await admin
      .from("orders")
      .select(
        "is_quote, is_wedding, photo_request, subtotal, delivery_fee, discount, coupon_code, total, deposit_required, due_date"
      )
      .eq("id", id)
      .eq("ref", ref)
      .maybeSingle()
    if (order.error) throw order.error
    if (!order.data) return null

    const [items, attachments] = await Promise.all([
      admin
        .from("order_items")
        .select("id, name_snapshot, qty, line_total, is_custom_quote, stock_taken")
        .eq("order_id", id)
        .order("sort_order"),
      admin.from("order_attachments").select("kind").eq("order_id", id),
    ])
    if (items.error) throw items.error
    if (attachments.error) throw attachments.error

    return {
      ...order.data,
      items: items.data,
      attached: attachments.data.map((row) => row.kind),
    }
  } catch (error) {
    console.error("getLastOrderSummary failed", error)
    return null
  }
}
