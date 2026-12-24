// Discounts and coupon codes: one schema per form, used by the browser and the Server Action.
import * as z from "zod"

import { toWesternDigits } from "@/lib/format"
import { announcementText } from "@/lib/schemas/announcements"
import { amount, FIELD_MESSAGES, MAX_AMOUNT, parseAmount, requiredText, wholeNumber } from "@/lib/schemas/fields"
import { windowProblem, windowShape } from "@/lib/schemas/offer-window"
import { isUuid } from "@/lib/utils"

export const MAX_PERCENT = 90
export const HIGH_PERCENT = 30 // above it the form warns
export const MAX_PROMOTION_PRODUCTS = 200

// "announce": also publish it in the ribbon. The message is null until she edits the suggestion;
// the form sends the suggestion in its place.
const announceShape = {
  announce: z.boolean(),
  announce_message: z.string().nullable(),
}

type Values = { announce: boolean; announce_message: string | null } & Parameters<typeof windowProblem>[0]

function checkShared(values: Values, ctx: z.RefinementCtx) {
  const problem = windowProblem(values)
  if (problem) ctx.addIssue({ code: "custom", path: [problem.path], message: problem.message })
  if (values.announce && values.announce_message !== null) {
    const text = announcementText.safeParse(values.announce_message)
    if (!text.success) {
      ctx.addIssue({ code: "custom", path: ["announce_message"], message: text.error.issues[0].message })
    }
  }
}

// What was typed in the value field: a percentage, or dinars.
export function parseOfferValue(isPercent: boolean, text: string): number | null {
  const value = parseAmount(text.replace(/[%٪]/g, ""))
  return value !== null && value >= 1 && value <= (isPercent ? MAX_PERCENT : MAX_AMOUNT) ? value : null
}

function checkValue(isPercent: boolean, text: string, ctx: z.RefinementCtx) {
  if (parseOfferValue(isPercent, text) !== null) return
  ctx.addIssue({
    code: "custom",
    path: ["value"],
    message: !text.trim()
      ? FIELD_MESSAGES.required
      : isPercent
        ? FIELD_MESSAGES.range(1, MAX_PERCENT)
        : FIELD_MESSAGES.amount,
  })
}

export const promotionSchema = z
  .object({
    id: z.guid(),
    is_new: z.boolean(),
    name: requiredText(60),
    kind: z.enum(["percent", "fixed_price"]),
    value: z.string(),
    scope: z.enum(["products", "category"]),
    category_id: z.string(),
    product_ids: z.array(z.guid()).max(MAX_PROMOTION_PRODUCTS),
    ...windowShape,
    ...announceShape,
  })
  .superRefine((values, ctx) => {
    checkValue(values.kind === "percent", values.value, ctx)
    if (values.scope === "category" && !isUuid(values.category_id)) {
      ctx.addIssue({ code: "custom", path: ["category_id"], message: "اختاري الفئة." })
    }
    if (values.scope === "category" && values.kind === "fixed_price") {
      ctx.addIssue({ code: "custom", path: ["value"], message: "السعر الثابت للمنتجات المختارة فقط." })
    }
    if (values.scope === "products" && values.product_ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["product_ids"], message: "اختاري منتجاً واحداً على الأقل." })
    }
    checkShared(values, ctx)
  })
  .transform((values) => ({
    ...values,
    value: parseOfferValue(values.kind === "percent", values.value) ?? 0,
    category_id: values.scope === "category" ? values.category_id : null,
    product_ids: values.scope === "products" ? [...new Set(values.product_ids)] : [],
  }))
export type PromotionValues = z.input<typeof promotionSchema>

// "eid 10" → "EID10"
export const normalizeCouponCode = (value: string) => toWesternDigits(value).replace(/\s/g, "").toUpperCase()

export const couponSchema = z
  .object({
    id: z.guid(),
    is_new: z.boolean(),
    code: z
      .string()
      .transform(normalizeCouponCode)
      .pipe(
        z
          .string()
          .min(1, FIELD_MESSAGES.required)
          .regex(/^[A-Z0-9]{3,20}$/, "من 3 إلى 20 حرفاً لاتينياً أو رقماً، دون رموز.")
      ),
    kind: z.enum(["percent", "amount"]),
    value: z.string(),
    min_subtotal: amount(),
    max_uses: z.string().transform((value, ctx) => {
      if (!value.trim()) return null
      const uses = wholeNumber(1, 100_000).safeParse(value)
      if (uses.success) return uses.data
      ctx.addIssue({ code: "custom", message: uses.error.issues[0].message })
      return z.NEVER
    }),
    once_per_phone: z.boolean(),
    ...windowShape,
    ...announceShape,
  })
  .superRefine((values, ctx) => {
    checkValue(values.kind === "percent", values.value, ctx)
    checkShared(values, ctx)
  })
  .transform((values) => ({
    ...values,
    value: parseOfferValue(values.kind === "percent", values.value) ?? 0,
  }))
export type CouponValues = z.input<typeof couponSchema>

export const reviewStatusSchema = z.object({
  id: z.guid(),
  status: z.enum(["pending", "published", "hidden"]),
})
export type ReviewStatus = z.input<typeof reviewStatusSchema>["status"]
