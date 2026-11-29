"use server"

import type * as z from "zod"

import { ActionError, adminAction, type AdminContext, type DbMessages } from "@/lib/admin/action"
import { paymentInstant, shopInstant } from "@/lib/format-date"
import { dbErrorCode, type DbErrorCode } from "@/lib/rpc-types"
import { idSchema, toggleSchema } from "@/lib/schemas/fields"
import {
  attendanceSchema,
  bookingPaymentSchema,
  bookingSchema,
  cancelBookingSchema,
  removeBookingPaymentSchema,
  workshopSchema,
} from "@/lib/schemas/workshops"

const revalidate = ["/admin/workshops"]

// What the database refuses (..._workshops.sql), in words the owner can act on.
const REFUSALS: Partial<Record<DbErrorCode, string>> = {
  ML_WORKSHOP_FULL: "لا تتّسع المقاعد المتبقية لهذا الحجز. قلّلي العدد أو زيدي مقاعد الورشة.",
  ML_SEATS_BELOW_BOOKED: "عدد المقاعد أقل من المحجوز. ألغي حجزاً أو اكتبي عدداً أكبر.",
  ML_WORKSHOP_HAS_BOOKINGS: "في هذه الورشة حجوزات. ألغيها أولاً، أو أوقفي الورشة.",
  ML_REFUND_TOO_HIGH: "مجموع الاسترجاع يتجاوز المبلغ المدفوع. راجعي دفعات الاسترجاع.",
}

// adminAction (requireAdmin, Zod, Arabic errors, revalidation) plus the workshop refusals.
async function workshopAction<Schema extends z.ZodType, Result = void>(
  schema: Schema,
  input: unknown,
  handler: (data: z.output<Schema>, context: AdminContext) => Promise<Result>,
  dbMessages?: DbMessages
) {
  return adminAction(
    schema,
    input,
    async (data, context) => {
      try {
        return await handler(data, context)
      } catch (error) {
        const code = dbErrorCode(error as { message?: string })
        const message = code ? REFUSALS[code] : undefined
        if (message) throw new ActionError(message)
        throw error
      }
    },
    { revalidate, dbMessages }
  )
}

// ---------------------------------------------------------------------------------------------
// Workshops
// ---------------------------------------------------------------------------------------------
export async function saveWorkshop(input: unknown) {
  return workshopAction(
    workshopSchema,
    input,
    async ({ id, date, start_time, end_time, ...fields }, { supabase }) => {
      const row = {
        ...fields,
        starts_at: shopInstant(date, start_time),
        ends_at: end_time ? shopInstant(date, end_time) : null,
      }
      const query = id
        ? supabase.from("workshops").update(row).eq("id", id)
        : supabase.from("workshops").insert(row)
      const { data } = await query.select("id").single().throwOnError()
      return { id: data.id }
    }
  )
}

export async function setWorkshopPublic(input: unknown) {
  return workshopAction(toggleSchema, input, async ({ id, active }, { supabase }) => {
    await supabase
      .from("workshops")
      .update({ is_public: active })
      .eq("id", id)
      .select("id")
      .single()
      .throwOnError()
  })
}

export async function deleteWorkshop(input: unknown) {
  return workshopAction(idSchema, input, async ({ id }, { supabase }) => {
    const { error } = await supabase.from("workshops").delete().eq("id", id).select("id").single()
    if (!error) return
    // A cancelled booking that holds money: Postgres reports 23503, or 23001 in newer versions.
    if (error.code === "23503" || error.code === "23001") {
      throw new ActionError("في هذه الورشة دفعات مسجّلة، فلا يمكن حذفها. أوقفيها بدلاً من ذلك.")
    }
    throw error
  })
}

// ---------------------------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------------------------
export async function saveBooking(input: unknown) {
  return workshopAction(
    bookingSchema,
    input,
    async ({ id, is_new, workshop_id, ...fields }, { supabase }) => {
      if (is_new) {
        const { error } = await supabase
          .from("workshop_bookings")
          .insert({ id, workshop_id, ...fields, source: "admin" })
        // The browser chose the id: a clash is a repeated submit of a booking already saved.
        if (error && error.code !== "23505") throw error
        return
      }
      await supabase
        .from("workshop_bookings")
        .update(fields)
        .eq("id", id)
        .eq("workshop_id", workshop_id)
        .select("id")
        .single()
        .throwOnError()
    }
  )
}

export async function setAttendance(input: unknown) {
  return workshopAction(attendanceSchema, input, async ({ id, attended }, { supabase }) => {
    await supabase
      .from("workshop_bookings")
      .update({ attended })
      .eq("id", id)
      .select("id")
      .single()
      .throwOnError()
  })
}

export async function setBookingCancelled(input: unknown) {
  return workshopAction(cancelBookingSchema, input, async ({ id, cancelled }, { supabase }) => {
    await supabase
      .from("workshop_bookings")
      .update({ is_cancelled: cancelled })
      .eq("id", id)
      .select("id")
      .single()
      .throwOnError()
  })
}

// ---------------------------------------------------------------------------------------------
// Payments (the shared payments table, with workshop_booking_id)
// ---------------------------------------------------------------------------------------------
export async function addBookingPayment(input: unknown) {
  return workshopAction(
    bookingPaymentSchema,
    input,
    async ({ id, booking_id, date, ...payment }, { supabase }) => {
      const { error } = await supabase.from("payments").insert({
        id,
        workshop_booking_id: booking_id,
        ...payment,
        received_at: paymentInstant(date),
      })
      // The browser chose the id: a clash is a repeated submit of a payment already recorded.
      if (error && error.code !== "23505") throw error
    }
  )
}

export async function removeBookingPayment(input: unknown) {
  return workshopAction(
    removeBookingPaymentSchema,
    input,
    async ({ id, booking_id }, { supabase }) => {
      await supabase
        .from("payments")
        .delete()
        .eq("id", id)
        .eq("workshop_booking_id", booking_id)
        .select("id")
        .single()
        .throwOnError()
    }
  )
}
