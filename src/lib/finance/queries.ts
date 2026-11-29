// Reads for the finance screens, with the signed-in admin's client (RLS applies).
// Every sum, percentage and balance comes from the database (finance_summary, finance_breakdown,
// finance_trend, order_balances). The record lists below select rows with the same period bounds
// the functions use, and add nothing up. A failed query throws: the admin error screen offers
// a retry.
import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import type { DateRange } from "@/lib/finance/period"
import type {
  FinanceBreakdown,
  FinanceSummary,
  FinanceTrend,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
} from "@/lib/rpc-types"

type Client = AdminContext["supabase"]

export const RECORDS_PAGE_SIZE = 30

export async function loadSummary(supabase: Client, range: DateRange): Promise<FinanceSummary> {
  const { data } = await supabase
    .rpc("finance_summary", { p_from: range.from, p_to: range.to })
    .throwOnError()
  return data as unknown as FinanceSummary
}

export async function loadBreakdown(supabase: Client, range: DateRange): Promise<FinanceBreakdown> {
  const { data } = await supabase
    .rpc("finance_breakdown", { p_from: range.from, p_to: range.to })
    .throwOnError()
  return data as unknown as FinanceBreakdown
}

export async function loadTrend(supabase: Client): Promise<FinanceTrend> {
  const { data } = await supabase.rpc("finance_trend", { p_months: 12 }).throwOnError()
  return data as unknown as FinanceTrend
}

export async function loadCategoryIds(supabase: Client): Promise<string[]> {
  const { data } = await supabase
    .from("categories")
    .select("id")
    .order("sort_order")
    .order("name")
    .throwOnError()
  return data.map((category) => category.id)
}

// The instants the finance functions count between: [start, end).
export async function loadPeriodBounds(supabase: Client, range: DateRange) {
  const { data } = await supabase
    .rpc("shop_period_bounds", { p_from: range.from, p_to: range.to })
    .throwOnError()
  const bounds = data[0]
  if (!bounds) throw new Error("shop_period_bounds returned no row")
  return { start: bounds.start_at, end: bounds.end_at }
}

// ---------------------------------------------------------------------------------------------
// Records behind the figures, one page at a time
// ---------------------------------------------------------------------------------------------
const rangeOf = (page: number) =>
  [(page - 1) * RECORDS_PAGE_SIZE, page * RECORDS_PAGE_SIZE - 1] as const

// PostgREST answers PGRST103 when the page starts after the last row.
function pageResult<T>(result: {
  data: T[] | null
  count: number | null
  error: { code?: string; message: string } | null
}): { rows: T[]; count: number } {
  if (result.error && result.error.code !== "PGRST103") {
    console.error("finance records failed", result.error.code, result.error.message)
    throw new Error("finance records failed")
  }
  return { rows: result.data ?? [], count: result.count ?? 0 }
}

export type PaymentRecord = {
  id: string
  kind: PaymentKind
  method: PaymentMethod
  amount: number // positive; kind 'refund' means money given back
  received_at: string
  order: { id: string; ref: string; customer_name: string } | null
  booking: { name: string; workshop_id: string; workshop_title: string | null } | null
}

export async function loadPayments(
  supabase: Client,
  range: DateRange,
  method: PaymentMethod | null,
  page: number
) {
  const bounds = await loadPeriodBounds(supabase, range)
  let query = supabase
    .from("payments")
    .select(
      "id, kind, method, amount, received_at, order_id, orders(ref, customer_name), workshop_bookings(name, workshop_id, workshops(title))",
      { count: "exact" }
    )
    .gte("received_at", bounds.start)
    .lt("received_at", bounds.end)
  if (method) query = query.eq("method", method)

  const { rows, count } = pageResult(
    await query
      .order("received_at", { ascending: false })
      .order("id")
      .range(...rangeOf(page))
  )
  return {
    count,
    rows: rows.map(
      (row): PaymentRecord => ({
        id: row.id,
        kind: row.kind,
        method: row.method,
        amount: row.amount,
        received_at: row.received_at,
        order:
          row.order_id && row.orders
            ? { id: row.order_id, ref: row.orders.ref, customer_name: row.orders.customer_name }
            : null,
        booking: row.workshop_bookings
          ? {
              name: row.workshop_bookings.name,
              workshop_id: row.workshop_bookings.workshop_id,
              workshop_title: row.workshop_bookings.workshops?.title ?? null,
            }
          : null,
      })
    ),
  }
}

export async function loadDelivered(supabase: Client, range: DateRange, page: number) {
  const bounds = await loadPeriodBounds(supabase, range)
  return pageResult(
    await supabase
      .from("orders")
      .select("id, ref, customer_name, total, delivered_at", { count: "exact" })
      .eq("status", "delivered")
      .gte("delivered_at", bounds.start)
      .lt("delivered_at", bounds.end)
      .order("delivered_at", { ascending: false })
      .order("ref", { ascending: false })
      .range(...rangeOf(page))
  )
}

export type OutstandingRecord = {
  id: string
  ref: string
  customer_name: string
  status: OrderStatus
  total: number
  balance: number
}

// Same rows as finance_summary.outstanding: open orders with a positive balance, today.
export async function loadOutstanding(supabase: Client, page: number) {
  const { rows, count } = pageResult(
    await supabase
      .from("order_balances")
      .select("order_id, ref, status, total, balance", { count: "exact" })
      .eq("is_open", true)
      .gt("balance", 0)
      .order("balance", { ascending: false })
      .order("ref")
      .range(...rangeOf(page))
  )

  const ids = rows.flatMap((row) => (row.order_id ? [row.order_id] : []))
  const names = new Map<string, string>()
  if (ids.length) {
    const { data } = await supabase
      .from("orders")
      .select("id, customer_name")
      .in("id", ids)
      .throwOnError()
    for (const order of data) names.set(order.id, order.customer_name)
  }

  return {
    count,
    // View columns are typed as nullable; these come from NOT NULL columns.
    rows: rows.map(
      (row): OutstandingRecord => ({
        id: row.order_id!,
        ref: row.ref!,
        customer_name: names.get(row.order_id!) ?? row.ref!,
        status: row.status!,
        total: row.total!,
        balance: row.balance!,
      })
    ),
  }
}
