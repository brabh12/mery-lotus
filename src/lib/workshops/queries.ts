// Reads for the admin workshop screens, with the signed-in admin's client (RLS applies).
// Seat counts, balances and money totals come from the workshop_stats and
// workshop_booking_balances views.
import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import type { Tables } from "@/lib/database.types"
import { shopInstant } from "@/lib/format-date"

type Client = AdminContext["supabase"]

export const WORKSHOP_LIST_LIMIT = 100

export type WorkshopTab = "upcoming" | "past"

export type WorkshopStats = {
  bookings: number
  booked: number
  remaining: number
  collected: number // payments net of refunds
  outstanding: number
}

export type Workshop = Tables<"workshops"> & WorkshopStats

export type Booking = Tables<"workshop_bookings"> & {
  paid: number // net of refunds
  balance: number
  overpaid: number
  blacklisted: boolean
  payments: Tables<"payments">[] // newest first
}

function statsOf(
  workshop: Tables<"workshops">,
  row: Tables<"workshop_stats"> | undefined
): Workshop {
  // View columns are typed as nullable; these are never null.
  return {
    ...workshop,
    bookings: row?.bookings_count ?? 0,
    booked: row?.booked_seats ?? 0,
    remaining: row?.remaining_seats ?? workshop.seats,
    collected: row?.collected ?? 0,
    outstanding: row?.outstanding ?? 0,
  }
}

// "Upcoming" includes everything from the start of today in the shop zone, soonest first.
export async function loadWorkshops(
  supabase: Client,
  tab: WorkshopTab,
  today: string
): Promise<Workshop[]> {
  const startOfToday = shopInstant(today)
  const base = supabase.from("workshops").select("*")
  const filtered =
    tab === "upcoming" ? base.gte("starts_at", startOfToday) : base.lt("starts_at", startOfToday)
  const { data } = await filtered
    .order("starts_at", { ascending: tab === "upcoming" })
    .order("id")
    .limit(WORKSHOP_LIST_LIMIT)
    .throwOnError()
  if (data.length === 0) return []

  const stats = await supabase
    .from("workshop_stats")
    .select("*")
    .in(
      "workshop_id",
      data.map((workshop) => workshop.id)
    )
    .throwOnError()
  const byId = new Map(stats.data.map((row) => [row.workshop_id, row]))
  return data.map((workshop) => statsOf(workshop, byId.get(workshop.id)))
}

// null when there is no such workshop.
export async function loadWorkshop(
  supabase: Client,
  id: string
): Promise<{ workshop: Workshop; bookings: Booking[]; started: boolean } | null> {
  const [workshop, stats, bookings, balances] = await Promise.all([
    supabase.from("workshops").select("*").eq("id", id).maybeSingle().throwOnError(),
    supabase.from("workshop_stats").select("*").eq("workshop_id", id).maybeSingle().throwOnError(),
    supabase
      .from("workshop_bookings")
      .select("*, payments(*), customers(is_blacklisted)")
      .eq("workshop_id", id)
      .order("created_at")
      .order("id")
      .throwOnError(),
    supabase.from("workshop_booking_balances").select("*").eq("workshop_id", id).throwOnError(),
  ])
  if (!workshop.data) return null

  const byBooking = new Map(balances.data.map((row) => [row.booking_id, row]))
  return {
    workshop: statsOf(workshop.data, stats.data ?? undefined),
    // The online page stops taking bookings at this moment.
    started: Date.parse(workshop.data.starts_at) <= Date.now(),
    bookings: bookings.data.map(({ payments, customers, ...booking }) => {
      const money = byBooking.get(booking.id)
      return {
        ...booking,
        paid: money?.paid_net ?? 0,
        balance: money?.balance ?? 0,
        overpaid: money?.overpaid ?? 0,
        blacklisted: customers?.is_blacklisted ?? false,
        payments: [...payments].sort((a, b) => b.received_at.localeCompare(a.received_at)),
      }
    }),
  }
}
