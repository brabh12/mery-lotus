// The public order form, validated by the same schema in the browser and in the server action.
// zod/mini keeps the client bundle small. The database (create_order) validates again and is
// the only place that prices anything: this schema carries ids, quantities and customer input.
import * as z from "zod/mini"

import { isValidPhoneDZ, normalizePhoneDZ, toWesternDigits } from "@/lib/format"
import type { CreateOrderPayload } from "@/lib/rpc-types"
import { MAX_UPLOAD_BYTES, MAX_UPLOADS_PER_ORDER, UPLOAD_KINDS, UPLOAD_LIMITS } from "@/lib/uploads"

// Same limits as create_order.
export const MAX_QTY = 1000
export const MAX_LINES = 30
export const MAX_EVENT_DAYS_AHEAD = 730
export const PHOTO_DESCRIPTION_MIN = 3
export const PHOTO_DESCRIPTION_MAX = 500

export const MESSAGES = {
  required: "هذا الحقل مطلوب.",
  nameShort: "اكتبي الاسم الكامل (حرفان على الأقل).",
  tooLong: "النص طويل جداً. اختصريه.",
  phone: "أدخلي رقم هاتف محمول صحيحاً يبدأ بـ 05 أو 06 أو 07 ويتكوّن من 10 أرقام.",
  instagram: "اكتبي اسم الحساب بالحروف اللاتينية والأرقام، دون مسافات.",
  wilaya: "اختاري الولاية.",
  commune: "اختاري البلدية.",
  deliveryType: "اختاري طريقة التوصيل.",
  address: "اكتبي عنوان المنزل بالتفصيل (5 أحرف على الأقل).",
  guestCount: "اكتبي عدد المدعوين بالأرقام.",
  items: "أضيفي منتجاً واحداً على الأقل.",
  itemsOrPhoto: "اختاري منتجاً أو أرسلي صورة.",
  tooManyLines: "بلغتِ الحد الأقصى من المنتجات في طلبية واحدة.",
  photoDescription: "اكتبي وصفاً قصيراً لما تريدين.",
  photoDescriptionShort: "أضيفي تفصيلاً أكثر من فضلكِ.",
  photoDescriptionLong: "الوصف طويل جداً. اختصريه.",
  couponCode: "يتكوّن الكود من 3 إلى 20 حرفاً لاتينياً أو رقماً.",
} as const

export const orderLineSchema = z.object({
  product_id: z.guid(),
  qty: z.int().check(z.minimum(1), z.maximum(MAX_QTY)),
  option_ids: z.array(z.guid()).check(z.maxLength(20)),
})

export const customerSchema = z.object({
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
  instagram: z.string().check(z.trim(), z.regex(/^@?[A-Za-z0-9._]{0,30}$/, MESSAGES.instagram)),
})

export const deliverySchema = z
  .object({
    wilaya_code: z
      .nullable(z.int())
      .check(z.refine((value) => value !== null, MESSAGES.wilaya)),
    commune_id: z.nullable(z.int()),
    // Display only (summary step). The server sends commune_id to the database.
    commune_name: z.string().check(z.maxLength(80)),
    // True until the wilaya's commune list is loaded and turns out to be empty.
    commune_required: z.boolean(),
    type: z
      .nullable(z.enum(["home", "office"]))
      .check(z.refine((value) => value !== null, MESSAGES.deliveryType)),
    address: z.string().check(z.trim(), z.maxLength(300, MESSAGES.tooLong)),
  })
  .check(
    // `when` runs these even while sibling fields are still invalid, so all errors show at once.
    z.refine((d) => !d?.commune_required || d.wilaya_code === null || d.commune_id !== null, {
      path: ["commune_id"],
      error: MESSAGES.commune,
      when: () => true,
    }),
    z.refine((d) => d?.type !== "home" || (d.address?.trim().length ?? 0) >= 5, {
      path: ["address"],
      error: MESSAGES.address,
      when: () => true,
    })
  )

export const weddingSchema = z.object({
  event_date: z.string().check(z.regex(/^(\d{4}-\d{2}-\d{2})?$/)),
  guest_count: z
    .string()
    .check(z.trim(), z.regex(/^([1-9]\d{0,4}|100000)?$/, MESSAGES.guestCount)),
  theme_notes: z.string().check(z.trim(), z.maxLength(1000, MESSAGES.tooLong)),
})

// A photo request: the customer's pictures of a product (kept in memory, uploaded after the
// order is created) and her description, the only part stored in the draft and the order.
export const photoRequestSchema = z.object({
  description: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, MESSAGES.photoDescription),
      // Counted in characters, as the database does (char_length): an emoji is one.
      z.refine((text) => Array.from(text).length >= PHOTO_DESCRIPTION_MIN, MESSAGES.photoDescriptionShort),
      z.refine((text) => Array.from(text).length <= PHOTO_DESCRIPTION_MAX, MESSAGES.photoDescriptionLong)
    ),
})

// What she types, as the codes are stored: capitals and digits, no spaces or pasted marks.
export function normalizeCoupon(input: string): string {
  return toWesternDigits(input)
    .replace(/[\s\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .toUpperCase()
}

const COUPON_CODE = /^[A-Z0-9]{3,20}$/
export const isCouponCode = (code: string) => COUPON_CODE.test(code)

const orderShape = {
  // One per draft: a double submit returns the order already created.
  idempotency_key: z.string().check(z.minLength(8), z.maxLength(100)),
  // May be empty when there is a photo request (checked below).
  items: z.array(orderLineSchema).check(z.maxLength(MAX_LINES)),
  photo_request: z.nullable(photoRequestSchema),
  customer: customerSchema,
  delivery: deliverySchema,
  wedding: weddingSchema,
  notes: z.string().check(z.trim(), z.maxLength(1000, MESSAGES.tooLong)),
  coupon_code: z.string().check(z.regex(/^([A-Z0-9]{3,20})?$/, MESSAGES.couponCode)), // "": none
}

// Something to order: a product, a photo request, or both.
const somethingToOrder = z.refine(
  (value: unknown) => {
    const order = value as { items?: unknown[]; photo_request?: unknown } | undefined
    return (order?.items?.length ?? 0) > 0 || (order?.photo_request ?? null) !== null
  },
  { path: ["items"], error: MESSAGES.itemsOrPhoto, when: () => true }
)

// The photo request takes one of the MAX_LINES lines (create_order adds it as a line).
const roomForPhotoLine = z.refine(
  (value: unknown) => {
    const order = value as { items?: unknown[]; photo_request?: unknown } | undefined
    return (order?.photo_request ?? null) === null || (order?.items?.length ?? 0) < MAX_LINES
  },
  { path: ["items"], error: MESSAGES.tooManyLines, when: () => true }
)

export const orderSchema = z.object(orderShape).check(somethingToOrder, roomForPhotoLine)

export type OrderValues = z.input<typeof orderSchema>
export type OrderLineValues = z.input<typeof orderLineSchema>
export type ValidOrder = z.output<typeof orderSchema>

export const uploadRequestSchema = z.object({
  kind: z.enum(UPLOAD_KINDS),
  type: z.string().check(z.maxLength(100)),
  size: z.int().check(z.minimum(1), z.maximum(MAX_UPLOAD_BYTES)),
})

export type UploadRequest = z.input<typeof uploadRequestSchema>

function withinLimits(uploads: { kind: (typeof UPLOAD_KINDS)[number] }[]): boolean {
  return UPLOAD_KINDS.every(
    (kind) => uploads.filter((upload) => upload.kind === kind).length <= UPLOAD_LIMITS[kind]
  )
}

// What the submitOrder server action receives. A photo request comes with its photos.
export const submitOrderSchema = z
  .object({
    ...orderShape,
    honeypot: z.string().check(z.maxLength(500)),
    // The total on her screen. The database compares it with its own and never prices with it.
    expected_total: z.nullable(z.int().check(z.minimum(0))),
    uploads: z
      .array(uploadRequestSchema)
      .check(z.maxLength(MAX_UPLOADS_PER_ORDER), z.refine(withinLimits)),
  })
  .check(
    somethingToOrder,
    roomForPhotoLine,
    z.refine(
      (order) =>
        order.photo_request === null ||
        order.uploads.some((upload) => upload.kind === "request_photo")
    ),
    z.refine(
      (order) =>
        order.photo_request !== null ||
        order.uploads.every((upload) => upload.kind !== "request_photo")
    )
  )

export type SubmitOrderInput = z.input<typeof submitOrderSchema>

export const confirmUploadsSchema = z.object({
  idempotency_key: z.string().check(z.minLength(8), z.maxLength(100)),
  uploads: z
    .array(z.object({ kind: z.enum(UPLOAD_KINDS), path: z.string().check(z.maxLength(200)) }))
    .check(z.minLength(1), z.maxLength(MAX_UPLOADS_PER_ORDER), z.refine(withinLimits)),
})

export type ConfirmUploadsInput = z.input<typeof confirmUploadsSchema>

export const couponCheckSchema = z.object({
  code: z.string().check(z.regex(COUPON_CODE)),
  items: z.array(orderLineSchema).check(z.minLength(1), z.maxLength(MAX_LINES)),
})

export type CouponCheckInput = z.input<typeof couponCheckSchema>

export function toCreateOrderPayload(
  order: ValidOrder & { expected_total: number | null }
): CreateOrderPayload {
  const { customer, delivery, wedding } = order
  return {
    idempotency_key: order.idempotency_key,
    customer: {
      name: customer.name,
      phone: normalizePhoneDZ(customer.phone),
      instagram: customer.instagram.replace(/^@+/, "") || null,
    },
    delivery: {
      // Non-null: the schema refuses a missing wilaya or type.
      wilaya_code: delivery.wilaya_code!,
      commune_id: delivery.commune_id,
      type: delivery.type!,
      address: delivery.type === "home" ? delivery.address : null,
    },
    notes: order.notes || null,
    // The database reads this only when the order contains a wedding product.
    wedding: wedding.event_date
      ? {
          event_date: wedding.event_date,
          guest_count: wedding.guest_count ? Number(wedding.guest_count) : null,
          theme_notes: wedding.theme_notes || null,
        }
      : undefined,
    items: order.items.map(({ product_id, qty, option_ids }) => ({ product_id, qty, option_ids })),
    photo_request: order.photo_request ? { description: order.photo_request.description } : null,
    coupon_code: order.coupon_code || null,
    expected_total: order.expected_total,
  }
}
