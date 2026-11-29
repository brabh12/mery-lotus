// Reads for the admin home screen. Money figures come from finance_summary and order_balances.
import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import { loadPeriodBounds } from "@/lib/finance/queries"
import { addDays } from "@/lib/order/pricing"
import { UNFINISHED } from "@/lib/orders/status"
import type { OrderStatus } from "@/lib/rpc-types"

type Client = AdminContext["supabase"]

// "This week": today and the six days after it. Late orders are listed with it.
export const WEEK_DAYS = 7
export const DUE_LIMIT = 20
export const WAITING_LIMIT = 5

export const WAITING_STATUSES = ["new", "awaiting_deposit"] as const satisfies OrderStatus[]

// Unfinished orders due by the end of the week, earliest first, so late ones lead.
export async function loadDueOrders(supabase: Client, today: string) {
  const { data, count } = await supabase
    .from("orders")
    .select(
      "id, ref, customer_name, status, due_date, is_wedding, is_quote, order_items(name_snapshot, qty)",
      { count: "exact" }
    )
    .in("status", [...UNFINISHED])
    .lte("due_date", addDays(today, WEEK_DAYS - 1))
    .order("due_date")
    .order("created_at")
    .order("ref")
    .limit(DUE_LIMIT)
    .throwOnError()
  return { rows: data, count: count ?? data.length }
}

export type DueOrder = Awaited<ReturnType<typeof loadDueOrders>>["rows"][number]

// Orders still waiting for a confirmation, newest first.
export async function loadWaitingOrders(supabase: Client) {
  const [orders, templates] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, ref, customer_name, customer_phone, status, created_at, due_date, total, deposit_required, is_quote, is_wedding",
        { count: "exact" }
      )
      .in("status", [...WAITING_STATUSES])
      .order("created_at", { ascending: false })
      .order("ref", { ascending: false })
      .limit(WAITING_LIMIT)
      .throwOnError(),
    // The shop's own wording for the first message, editable in settings.
    supabase
      .from("message_templates")
      .select("key, body")
      .in("key", ["order_received", "deposit_request"])
      .eq("is_active", true)
      .throwOnError(),
  ])

  const ids = orders.data.map((order) => order.id)
  const paid = new Map<string, number>()
  const balances = new Map<string, number>()
  if (ids.length) {
    const { data } = await supabase
      .from("order_balances")
      .select("order_id, paid_net, balance")
      .in("order_id", ids)
      .throwOnError()
    for (const row of data) {
      paid.set(row.order_id!, row.paid_net ?? 0)
      balances.set(row.order_id!, row.balance ?? 0)
    }
  }

  return {
    count: orders.count ?? orders.data.length,
    templates: new Map(templates.data.map((template) => [template.key, template.body])),
    rows: orders.data.map((order) => ({
      ...order,
      // A required deposit that has not fully arrived.
      depositMissing: order.deposit_required > (paid.get(order.id) ?? 0),
      balance: balances.get(order.id) ?? order.total,
    })),
  }
}

export type WaitingOrder = Awaited<ReturnType<typeof loadWaitingOrders>>["rows"][number]

export async function loadTodayWorkshops(supabase: Client, today: string) {
  const bounds = await loadPeriodBounds(supabase, { from: today, to: today })
  const { data } = await supabase
    .from("workshops")
    .select("id, title, starts_at, place, seats, workshop_bookings(seats, is_cancelled)")
    .eq("is_active", true)
    .gte("starts_at", bounds.start)
    .lt("starts_at", bounds.end)
    .order("starts_at")
    .throwOnError()
  return data.map(({ workshop_bookings, ...workshop }) => ({
    ...workshop,
    booked: workshop_bookings
      .filter((booking) => !booking.is_cancelled)
      .reduce((seats, booking) => seats + booking.seats, 0),
  }))
}

export type TodayWorkshop = Awaited<ReturnType<typeof loadTodayWorkshops>>[number]
