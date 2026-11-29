// The public booking form (/atelier/[id]), validated by the same schema in the browser and in the
// server action. zod/mini keeps the client bundle small. create_workshop_booking validates again,
// computes the amount and counts the seats.
import * as z from "zod/mini"

import { isValidPhoneDZ, normalizePhoneDZ } from "@/lib/format"
import type { CreateWorkshopBookingPayload } from "@/lib/rpc-types"
import { MESSAGES } from "@/lib/schemas/order"

const MAX_SEATS = 100 // the real limit (per phone and per workshop) is in the database

const bookingShape = {
  name: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, MESSAGES.required),
      z.minLength(2, MESSAGES.nameShort),
      z.maxLength(100, MESSAGES.tooLong)
    ),
  phone: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, MESSAGES.required),
      z.maxLength(30, MESSAGES.phone),
      z.refine(isValidPhoneDZ, MESSAGES.phone)
    ),
  seats: z.int().check(z.minimum(1), z.maximum(MAX_SEATS)),
  notes: z.string().check(z.trim(), z.maxLength(500, MESSAGES.tooLong)),
}

export const bookingFormSchema = z.object(bookingShape)

export type BookingFormValues = z.input<typeof bookingFormSchema>

// What the submitBooking server action receives.
export const submitBookingSchema = z.object({
  ...bookingShape,
  // One per form: a double submit returns the booking already made.
  idempotency_key: z.string().check(z.minLength(8), z.maxLength(100)),
  workshop_id: z.guid(),
  honeypot: z.string().check(z.maxLength(500)),
})

export type SubmitBookingInput = z.input<typeof submitBookingSchema>

export function toBookingPayload(
  booking: z.output<typeof submitBookingSchema>
): CreateWorkshopBookingPayload {
  return {
    idempotency_key: booking.idempotency_key,
    workshop_id: booking.workshop_id,
    customer: { name: booking.name, phone: normalizePhoneDZ(booking.phone) },
    seats: booking.seats,
    notes: booking.notes || null,
  }
}
