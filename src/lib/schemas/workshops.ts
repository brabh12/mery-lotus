// Admin workshop forms: one schema per form, used by the browser and the Server Action. The
// database computes every amount and enforces the seat and refund limits again.
import * as z from "zod"

import { Constants } from "@/lib/database.types"
import { normalizePhoneDZ } from "@/lib/format"
import { shopToday } from "@/lib/format-date"
import { isShopPhone } from "@/lib/orders/schemas"
import {
  amount,
  calendarDate,
  FIELD_MESSAGES,
  optionalAmount,
  optionalText,
  requiredText,
  wholeNumber,
} from "@/lib/schemas/fields"

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export const workshopSchema = z
  .object({
    id: z.guid().nullable(), // null for a new workshop
    title: requiredText(120),
    date: calendarDate("اختاري تاريخ الورشة."),
    start_time: z.string().regex(TIME, "اختاري وقت البداية."),
    end_time: z.union([z.literal(""), z.string().regex(TIME, "هذا الوقت غير صحيح.")]),
    place: optionalText(200),
    seats: wholeNumber(1, 1000),
    price_per_seat: z.string().trim().min(1, FIELD_MESSAGES.required).pipe(amount()),
    notes: optionalText(2000),
    is_active: z.boolean(),
    is_public: z.boolean(),
  })
  .refine((w) => w.end_time === "" || w.end_time > w.start_time, {
    path: ["end_time"],
    message: "وقت الانتهاء يأتي بعد وقت البداية.",
  })
export type WorkshopValues = z.input<typeof workshopSchema>

export const bookingSchema = z.object({
  id: z.guid(), // chosen by the browser, so a repeated submit does not add the booking twice
  is_new: z.boolean(),
  workshop_id: z.guid(),
  name: requiredText(120),
  phone: z
    .string()
    .trim()
    .min(1, "هذا الحقل مطلوب.")
    .max(30, "اكتبي رقم هاتف صحيحاً.")
    .refine(isShopPhone, "اكتبي رقم هاتف يبدأ بـ 0 ويتكوّن من 9 أو 10 أرقام.")
    .transform(normalizePhoneDZ),
  seats: wholeNumber(1, 100),
  // Empty: the database computes seats x the seat price of this booking.
  amount_due: optionalAmount(),
  notes: optionalText(500),
})
export type BookingValues = z.input<typeof bookingSchema>

export const bookingPaymentSchema = z.object({
  id: z.guid(), // chosen by the browser: a repeated submit records the payment once
  booking_id: z.guid(),
  kind: z.enum(Constants.public.Enums.payment_kind),
  method: z.enum(Constants.public.Enums.payment_method),
  amount: amount().refine((value) => value > 0, "اكتبي المبلغ."),
  date: calendarDate("اختاري تاريخ الدفعة.").refine(
    (value) => value <= shopToday(),
    "تاريخ الدفعة لا يكون بعد اليوم."
  ),
  note: optionalText(500),
})
export type BookingPaymentValues = z.input<typeof bookingPaymentSchema>

export const removeBookingPaymentSchema = z.object({ id: z.guid(), booking_id: z.guid() })
export const attendanceSchema = z.object({ id: z.guid(), attended: z.boolean() })
export const cancelBookingSchema = z.object({ id: z.guid(), cancelled: z.boolean() })
