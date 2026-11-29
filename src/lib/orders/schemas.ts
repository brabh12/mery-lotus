// Input of the admin order actions, checked again on the server. The database enforces the same
// limits and computes every total.
import * as z from "zod"

import { Constants } from "@/lib/database.types"
import { isValidPhoneDZ, normalizePhoneDZ } from "@/lib/format"
import { CLOSING_STATUSES, STATUS_FLOW } from "@/lib/orders/status"
import { FIELD_MESSAGES, isCalendarDate, MAX_AMOUNT } from "@/lib/schemas/fields"
import { MAX_UPLOAD_BYTES } from "@/lib/uploads"

const ENUMS = Constants.public.Enums

export const MAX_ORDER_LINES = 30

export const ADMIN_MESSAGES = {
  required: "هذا الحقل مطلوب.",
  nameShort: "اكتبي الاسم (حرفان على الأقل).",
  tooLong: "النص طويل جداً. اختصريه.",
  phone: "اكتبي رقم هاتف يبدأ بـ 0 ويتكوّن من 9 أو 10 أرقام.",
  instagram: "اكتبي اسم الحساب بالحروف اللاتينية والأرقام، دون مسافات.",
  amount: "المبلغ كبير جداً.",
  amountRequired: "اكتبي المبلغ.",
  date: "تحققي من التاريخ.",
  items: "أضيفي منتجاً واحداً على الأقل.",
  guests: "اكتبي عدد المدعوين بالأرقام.",
} as const

const id = z.guid()
// AmountInput sends NaN for text parseAmount refuses ("10.5"), null for an empty field.
const whole = z.int({
  error: (issue) =>
    Number.isNaN(issue.input) ? FIELD_MESSAGES.amount : ADMIN_MESSAGES.amountRequired,
})
const amount = whole.min(0).max(MAX_AMOUNT, ADMIN_MESSAGES.amount)
const positiveAmount = whole
  .min(1, ADMIN_MESSAGES.amountRequired)
  .max(MAX_AMOUNT, ADMIN_MESSAGES.amount)
const date = z.string().refine(isCalendarDate, ADMIN_MESSAGES.date)
const optionalDate = z.string().refine((value) => value === "" || isCalendarDate(value), ADMIN_MESSAGES.date)
const text = (max: number) => z.string().trim().max(max, ADMIN_MESSAGES.tooLong)
const guests = z
  .int(ADMIN_MESSAGES.guests)
  .min(1, ADMIN_MESSAGES.guests)
  .max(100_000, ADMIN_MESSAGES.guests)
  .nullable()

// Algerian mobile or landline, stored in the local form.
export function isShopPhone(value: string): boolean {
  return isValidPhoneDZ(value) || /^0[0-9]{8,9}$/.test(normalizePhoneDZ(value))
}

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, ADMIN_MESSAGES.required)
    .min(2, ADMIN_MESSAGES.nameShort)
    .max(120, ADMIN_MESSAGES.tooLong),
  phone: z
    .string()
    .trim()
    .min(1, ADMIN_MESSAGES.required)
    .max(30, ADMIN_MESSAGES.phone)
    .refine(isShopPhone, ADMIN_MESSAGES.phone),
  instagram: z.string().trim().regex(/^@?[A-Za-z0-9._]{0,30}$/, ADMIN_MESSAGES.instagram),
})

export const deliverySchema = z.object({
  wilaya_code: z.int().min(1).max(99).nullable(),
  commune_id: z.int().positive().nullable(),
  delivery_type: z.enum(ENUMS.delivery_type),
  delivery_company_id: id.nullable(),
  address: text(300),
  delivery_fee: amount,
  tracking_number: text(60),
})

export const amountsSchema = z.object({
  discount: amount,
  deposit_required: amount,
})

export const detailsSchema = z.object({
  due_date: optionalDate,
  is_wedding: z.boolean(),
  event_date: optionalDate,
  guest_count: guests,
  theme_notes: text(1000),
  notes: text(1000),
  internal_notes: text(2000),
})

export const itemSchema = z.object({
  id, // chosen by the browser, so a repeated submit does not add the line twice
  product_id: id.nullable(),
  name: text(200),
  category_id: id.nullable(),
  option_ids: z.array(id).max(20).nullable(), // null: keep the stored options
  qty: z.int().min(1).max(1000),
  unit_price: amount.nullable(), // null: catalog price (new lines only)
})

export const paymentSchema = z.object({
  id,
  kind: z.enum(ENUMS.payment_kind),
  method: z.enum(ENUMS.payment_method),
  amount: positiveAmount,
  date,
  note: text(500),
})

export const refundSchema = paymentSchema.omit({ kind: true })

const guarded = { orderId: id, confirmDelivered: z.boolean() }

export const statusActionSchema = z.object({
  ...guarded,
  from: z.enum(ENUMS.order_status),
  to: z.enum(STATUS_FLOW),
})

export const closeActionSchema = z.object({
  ...guarded,
  from: statusActionSchema.shape.from,
  to: z.enum(CLOSING_STATUSES),
  refund: refundSchema.nullable(),
})

export const customerActionSchema = z.object({ ...guarded, customer: customerSchema })
export const deliveryActionSchema = z.object({ ...guarded, delivery: deliverySchema })
export const amountsActionSchema = z.object({ ...guarded, amounts: amountsSchema })
export const detailsActionSchema = z.object({ ...guarded, details: detailsSchema })
export const itemActionSchema = z.object({ ...guarded, item: itemSchema })
export const removeItemActionSchema = z.object({ ...guarded, itemId: id })
export const paymentActionSchema = z.object({ ...guarded, payment: paymentSchema })
export const removePaymentActionSchema = z.object({ ...guarded, paymentId: id })

export const photoRequestSchema = z.object({
  ...guarded,
  type: z.string().max(100),
  size: z.int().min(1).max(MAX_UPLOAD_BYTES),
})

export const photoConfirmSchema = z.object({
  ...guarded,
  kind: z.enum(["photo", "deposit_receipt", "reference"]),
  path: z.string().max(200),
})

export const removePhotoActionSchema = z.object({ ...guarded, attachmentId: id })

// The manual order form. null amounts and empty dates are filled in by the database.
export const newOrderSchema = z.object({
  idempotency_key: z.string().min(8).max(80),
  status: statusActionSchema.shape.to,
  customer: customerSchema,
  delivery: deliverySchema
    .omit({ delivery_fee: true, tracking_number: true })
    .extend({ fee: amount.nullable() }),
  items: z.array(itemSchema).min(1, ADMIN_MESSAGES.items).max(MAX_ORDER_LINES),
  discount: amount,
  deposit_required: amount.nullable(),
  due_date: optionalDate,
  wedding: z.object({
    is_wedding: z.boolean(),
    event_date: optionalDate,
    guest_count: guests,
    theme_notes: text(1000),
  }),
  notes: text(1000),
  internal_notes: text(2000),
})

export type CustomerInput = z.input<typeof customerSchema>
export type DeliveryInput = z.input<typeof deliverySchema>
export type AmountsInput = z.input<typeof amountsSchema>
export type DetailsInput = z.input<typeof detailsSchema>
export type ItemInput = z.input<typeof itemSchema>
export type PaymentInput = z.input<typeof paymentSchema>
export type NewOrderInput = z.input<typeof newOrderSchema>
