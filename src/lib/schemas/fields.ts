// Zod building blocks for admin forms, shared by the browser form and its Server Action.
// Inputs hold strings; the schemas turn them into what the database stores.
import * as z from "zod"

import { toWesternDigits } from "@/lib/format"

export const FIELD_MESSAGES = {
  required: "هذا الحقل مطلوب.",
  tooLong: (max: number) => `النص طويل جداً (الحد ${max} حرفاً).`,
  wholeNumber: "اكتبي رقماً صحيحاً دون فواصل عشرية.",
  range: (min: number, max: number) => `اكتبي رقماً بين ${min} و${max}.`,
  amount: "اكتبي المبلغ بالدينار، أرقاماً فقط.",
  amountTooLarge: "المبلغ أكبر من المسموح.",
} as const

export const MAX_AMOUNT = 100_000_000 // DZD, far above any real price or fee

export const requiredText = (max: number) =>
  z.string().trim().min(1, FIELD_MESSAGES.required).max(max, FIELD_MESSAGES.tooLong(max))

// Empty becomes null.
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, FIELD_MESSAGES.tooLong(max))
    .transform((value) => value || null)

// "1500", "١٥٠٠" or the grouped "1.500" / "1,500" / "1 500" → 1500. Anything else ("10.5") → null.
export function parseWholeNumber(value: string): number | null {
  const compact = toWesternDigits(value).replace(/\s/g, "")
  const digits = /^\d{1,3}([.,]\d{3})+$/.test(compact) ? compact.replace(/[.,]/g, "") : compact
  if (!/^\d{1,15}$/.test(digits)) return null
  return Number(digits)
}

// The one parser of every admin money field. Also takes what a bank SMS shows: "2 500,00 دج",
// "2500.00 DA". Only ".00" / ",00" pass as decimals, so "2500.50" → null, never 250050.
export function parseAmount(value: string): number | null {
  const bare = toWesternDigits(value)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "") // direction marks of pasted text
    .trim()
    .replace(/\s*(دج|DZD|DA)$/i, "")
    .replace(/[.,]00$/, "")
  return parseWholeNumber(bare)
}

// "YYYY-MM-DD" that is a real calendar day (rejects 2026-02-31).
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export const calendarDate = (missing: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, missing)
    .refine(isCalendarDate, "هذا التاريخ غير صحيح.")

export const wholeNumber = (min: number, max: number) =>
  z.string().transform((value, ctx) => {
    if (!value.trim()) {
      ctx.addIssue({ code: "custom", message: FIELD_MESSAGES.required })
      return z.NEVER
    }
    const number = parseWholeNumber(value)
    if (number === null) {
      ctx.addIssue({ code: "custom", message: FIELD_MESSAGES.wholeNumber })
      return z.NEVER
    }
    if (number < min || number > max) {
      ctx.addIssue({ code: "custom", message: FIELD_MESSAGES.range(min, max) })
      return z.NEVER
    }
    return number
  })

function toAmount(value: string, ctx: z.RefinementCtx<string>): number {
  const number = parseAmount(value)
  if (number === null || number > MAX_AMOUNT) {
    ctx.addIssue({
      code: "custom",
      message: number === null ? FIELD_MESSAGES.amount : FIELD_MESSAGES.amountTooLarge,
    })
    return z.NEVER
  }
  return number
}

// Integer dinars. Empty means 0; add a refine where 0 is not acceptable.
export const amount = () =>
  z.string().transform((value, ctx) => (value.trim() ? toAmount(value, ctx) : 0))

// Integer dinars, or null when empty.
export const optionalAmount = () =>
  z.string().transform((value, ctx) => (value.trim() ? toAmount(value, ctx) : null))

export const idSchema = z.object({ id: z.guid() })
export const reorderSchema = z.object({ ids: z.array(z.guid()).min(1).max(500) })
export const toggleSchema = z.object({ id: z.guid(), active: z.boolean() })
