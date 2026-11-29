"use server"

import { allowAll, clientIp, ipRateKey } from "@/lib/anti-abuse"
import type { Json } from "@/lib/database.types"
import { normalizePhoneDZ } from "@/lib/format"
import { dbErrorCode, type CreateWorkshopBookingResult, type DbErrorCode } from "@/lib/rpc-types"
import {
  submitBookingSchema,
  toBookingPayload,
  type SubmitBookingInput,
} from "@/lib/schemas/workshop-booking"
import { createAdminClient } from "@/lib/supabase/admin"

export type BookingFailure =
  | Exclude<DbErrorCode, "ML_BLACKLISTED"> // sent as "rejected": a blacklist is private
  | "invalid" // the browser schema should have caught it
  | "rejected" // honeypot or blacklist
  | "rate_limited"
  | "unavailable" // configuration or network

export type SubmitBookingResult =
  | { ok: true; seats: number; amount_due: number }
  | { ok: false; reason: BookingFailure }

// Loose for the same reason as the order form (shared carrier addresses).
const BOOKINGS_PER_IP_HOUR = 10
const BOOKINGS_PER_IP_DAY = 30
// Bookings are free to make: without this, one address can fill a workshop with made-up phones.
const BOOKINGS_PER_IP_WORKSHOP_DAY = 2
const BOOKINGS_PER_PHONE_HOUR = 5

// Same pipeline as submitOrder: Zod, honeypot, rate limits, then the database
// function with the service role.
export async function submitBooking(input: SubmitBookingInput): Promise<SubmitBookingResult> {
  const parsed = submitBookingSchema.safeParse(input)
  if (!parsed.success) return { ok: false, reason: "invalid" }
  const booking = parsed.data

  if (booking.honeypot !== "") return { ok: false, reason: "rejected" }

  try {
    const ip = await clientIp()

    const phone = normalizePhoneDZ(booking.phone)
    const allowed = await allowAll([
      { key: ipRateKey("booking", ip), max: BOOKINGS_PER_IP_HOUR, window: "1 hour" },
      { key: ipRateKey("booking:day", ip), max: BOOKINGS_PER_IP_DAY, window: "24 hours" },
      {
        key: ipRateKey(`booking:${booking.workshop_id}`, ip),
        max: BOOKINGS_PER_IP_WORKSHOP_DAY,
        window: "24 hours",
      },
      { key: `booking:phone:${phone}`, max: BOOKINGS_PER_PHONE_HOUR, window: "1 hour" },
    ])
    if (!allowed) return { ok: false, reason: "rate_limited" }

    const { data, error } = await createAdminClient().rpc("create_workshop_booking", {
      payload: toBookingPayload(booking) as unknown as Json,
    })
    if (error) {
      const code = dbErrorCode(error)
      if (code) return { ok: false, reason: code === "ML_BLACKLISTED" ? "rejected" : code }
      throw error
    }
    const result = data as unknown as CreateWorkshopBookingResult
    return { ok: true, seats: result.seats, amount_due: result.amount_due }
  } catch (error) {
    console.error("submitBooking failed", error)
    return { ok: false, reason: "unavailable" }
  }
}
