// Reads for the customer screens. Customers are derived from orders (BRIEF §4.7): the list and
// the detail add up the orders and payments of each customer. Runs with the admin's client (RLS).
import "server-only"

import type { requireAdmin } from "@/lib/auth/admin"
import { CUSTOMER_PAGE_SIZE, type CustomerFilters } from "@/lib/customers/filters"
import type { Tables } from "@/lib/database.types"
import { normalizePhoneDZ } from "@/lib/format"
import { searchKey } from "@/lib/order/text"
import type { OrderStatus } from "@/lib/rpc-types"

type Client = Awaited<ReturnType<typeof requireAdmin>>["supabase"]

// PostgREST returns at most 1000 rows per request, so each table is read in pages.
const PAGE = 1000

async function readAll<T>(
  what: string,
  readPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await readPage(from, from + PAGE - 1)
    if (error) {
      console.error(`${what} failed`, error.message)
      throw new Error(`${what} failed`)
    }
    const page = data ?? []
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

export type CustomerRow = {
  id: string
  phone: string
  name: string // the saved name, else the name on the latest order
  isBlacklisted: boolean
  orderCount: number
  paid: number // payments received, net of refunds, over all orders
  lastOrderAt: string | null // timestamp of the latest order
}

export type CustomerList = {
  total: number // customers matching the search
  rows: CustomerRow[] // one page
}

type Totals = { orderCount: number; paid: number; lastOrderAt: string | null; lastName: string | null }

// Searching: names ignore Arabic letter variants; a phone number matches by its digits.
function matches(customer: { name: string; phone: string }, q: string): boolean {
  if (!q) return true
  const digits = normalizePhoneDZ(q).replace(/\D/g, "")
  const onlyNumber = /^[\d\s+().\-]+$/.test(q.trim())
  if (onlyNumber) return digits.length > 0 && customer.phone.includes(digits)
  return searchKey(customer.name).includes(searchKey(q))
}

const byRecent = (a: CustomerRow, b: CustomerRow) =>
  (b.lastOrderAt ?? "").localeCompare(a.lastOrderAt ?? "") || a.name.localeCompare(b.name, "ar")

const SORTERS: Record<CustomerFilters["sort"], (a: CustomerRow, b: CustomerRow) => number> = {
  recent: byRecent,
  orders: (a, b) => b.orderCount - a.orderCount || byRecent(a, b),
  paid: (a, b) => b.paid - a.paid || byRecent(a, b),
  name: (a, b) => a.name.localeCompare(b.name, "ar") || byRecent(a, b),
}

export async function loadCustomers(supabase: Client, filters: CustomerFilters): Promise<CustomerList> {
  const [customers, orders, balances] = await Promise.all([
    readAll("customers", (from, to) =>
      supabase.from("customers").select("id, phone, name, is_blacklisted").order("id").range(from, to)
    ),
    readAll("orders", (from, to) =>
      supabase
        .from("orders")
        .select("id, customer_id, customer_name, created_at")
        .order("id")
        .range(from, to)
    ),
    readAll("order_balances", (from, to) =>
      supabase
        .from("order_balances")
        .select("order_id, customer_id, paid_net")
        .order("order_id")
        .range(from, to)
    ),
  ])

  const totals = new Map<string, Totals>()
  const of = (customerId: string) => {
    let entry = totals.get(customerId)
    if (!entry) totals.set(customerId, (entry = { orderCount: 0, paid: 0, lastOrderAt: null, lastName: null }))
    return entry
  }

  for (const order of orders) {
    if (!order.customer_id) continue
    const entry = of(order.customer_id)
    entry.orderCount += 1
    if (!entry.lastOrderAt || order.created_at > entry.lastOrderAt) {
      entry.lastOrderAt = order.created_at
      entry.lastName = order.customer_name
    }
  }
  for (const balance of balances) {
    if (balance.customer_id) of(balance.customer_id).paid += balance.paid_net ?? 0
  }

  // A customer whose orders all moved to another phone (a corrected typo) is left out, unless
  // she is blocked: the owner must still be able to unblock her.
  const listed = customers.filter((customer) => totals.has(customer.id) || customer.is_blacklisted)
  const rows: CustomerRow[] = listed.map((customer) => {
    const total = totals.get(customer.id)
    return {
      id: customer.id,
      phone: customer.phone,
      name: customer.name || total?.lastName || customer.phone,
      isBlacklisted: customer.is_blacklisted,
      orderCount: total?.orderCount ?? 0,
      paid: total?.paid ?? 0,
      lastOrderAt: total?.lastOrderAt ?? null,
    }
  })

  const found = rows
    .filter((row) => matches(row, filters.q))
    .sort(SORTERS[filters.sort])
  const start = (filters.page - 1) * CUSTOMER_PAGE_SIZE

  return { total: found.length, rows: found.slice(start, start + CUSTOMER_PAGE_SIZE) }
}

export type CustomerOrder = {
  id: string
  ref: string
  status: OrderStatus
  total: number
  isQuote: boolean
  balance: number // open amount; 0 when paid
  createdAt: string
  dueDate: string | null
}

export type CustomerDetail = {
  id: string
  phone: string
  name: string
  instagram: string
  notes: string
  isBlacklisted: boolean
  blacklistReason: string
  paid: number // on orders only
  orders: CustomerOrder[] // newest first
  workshopsPaid: number
  bookings: CustomerBooking[] // latest workshop first
}

export type CustomerBooking = {
  id: string
  workshopId: string
  title: string
  startsAt: string
  seats: number
  isCancelled: boolean
  amountDue: number
  paid: number // net of refunds
  balance: number
  overpaid: number
  payments: Pick<Tables<"payments">, "id" | "kind" | "method" | "amount" | "received_at" | "note">[]
}

// null: no customer with this id.
export async function loadCustomerDetail(supabase: Client, id: string): Promise<CustomerDetail | null> {
  const { data: customer } = await supabase
    .from("customers")
    .select("id, phone, name, instagram, notes, is_blacklisted, blacklist_reason")
    .eq("id", id)
    .maybeSingle()
    .throwOnError()
  if (!customer) return null

  const [orders, balances, bookings] = await Promise.all([
    supabase
      .from("orders")
      .select("id, ref, status, total, is_quote, created_at, due_date, customer_name")
      .eq("customer_id", id)
      .order("created_at", { ascending: false })
      .throwOnError(),
    supabase
      .from("order_balances")
      .select("order_id, balance, paid_net")
      .eq("customer_id", id)
      .throwOnError(),
    loadBookings(supabase, id, customer.phone),
  ])

  const byOrder = new Map(balances.data.map((row) => [row.order_id, row]))
  const rows: CustomerOrder[] = orders.data.map((order) => {
    const balance = byOrder.get(order.id)
    return {
      id: order.id,
      ref: order.ref,
      status: order.status,
      total: order.total,
      isQuote: order.is_quote,
      balance: balance?.balance ?? 0,
      createdAt: order.created_at,
      dueDate: order.due_date,
    }
  })

  return {
    id: customer.id,
    phone: customer.phone,
    name: customer.name || orders.data[0]?.customer_name || customer.phone,
    instagram: customer.instagram ?? "",
    notes: customer.notes ?? "",
    isBlacklisted: customer.is_blacklisted,
    blacklistReason: customer.blacklist_reason ?? "",
    paid: balances.data.reduce((sum, row) => sum + (row.paid_net ?? 0), 0),
    orders: rows,
    workshopsPaid: bookings.reduce((sum, booking) => sum + booking.paid, 0),
    bookings,
  }
}

// Booked under the same phone number. A booking made before her first order has no customer
// link, so the number is what matches.
async function loadBookings(
  supabase: Client,
  customerId: string,
  phone: string // digits only: the customers table checks its form
): Promise<CustomerBooking[]> {
  const { data } = await supabase
    .from("workshop_bookings")
    .select(
      "id, workshop_id, seats, amount_due, is_cancelled, workshops(title, starts_at), payments(id, kind, method, amount, received_at, note)"
    )
    .or(`customer_id.eq.${customerId},phone.eq.${phone}`)
    .throwOnError()
  if (data.length === 0) return []

  const { data: balances } = await supabase
    .from("workshop_booking_balances")
    .select("booking_id, paid_net, balance, overpaid")
    .in(
      "booking_id",
      data.map((booking) => booking.id)
    )
    .throwOnError()
  const byBooking = new Map(balances.map((row) => [row.booking_id, row]))

  return data
    .map((booking) => {
      const money = byBooking.get(booking.id)
      return {
        id: booking.id,
        workshopId: booking.workshop_id,
        title: booking.workshops?.title ?? "ورشة",
        startsAt: booking.workshops?.starts_at ?? "",
        seats: booking.seats,
        isCancelled: booking.is_cancelled,
        amountDue: booking.amount_due,
        paid: money?.paid_net ?? 0,
        balance: money?.balance ?? 0,
        overpaid: money?.overpaid ?? 0,
        payments: [...booking.payments].sort((a, b) => b.received_at.localeCompare(a.received_at)),
      }
    })
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
}
