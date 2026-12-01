// Settings forms: one schema per form, used by the browser and the Server Action.
import * as z from "zod"

import { isValidPhoneDZ, normalizePhoneDZ } from "@/lib/format"
import { TEMPLATE_VARIABLES } from "@/lib/orders/templates"
import {
  amount,
  FIELD_MESSAGES,
  MAX_AMOUNT,
  optionalText,
  parseAmount,
  requiredText,
  wholeNumber,
} from "@/lib/schemas/fields"

// ---------------------------------------------------------------------------------------------
// The settings row
// ---------------------------------------------------------------------------------------------
export const identitySchema = z.object({
  shop_name: requiredText(80),
  whatsapp_number: z.string().transform((value, ctx) => {
    if (!value.trim()) return null
    if (!isValidPhoneDZ(value)) {
      ctx.addIssue({
        code: "custom",
        message: "أدخلي رقم هاتف محمول صحيحاً يبدأ بـ 05 أو 06 أو 07 ويتكوّن من 10 أرقام.",
      })
      return z.NEVER
    }
    return normalizePhoneDZ(value)
  }),
})
export type IdentityValues = z.input<typeof identitySchema>

export const depositSchema = z.object({
  deposit_percent: wholeNumber(0, 100),
  deposit_min_subtotal: amount(),
  deposit_always_wedding: z.boolean(),
})
export type DepositValues = z.input<typeof depositSchema>

export const paymentSchema = z.object({ payment_info: optionalText(1000) })
export type PaymentValues = z.input<typeof paymentSchema>

export const intakeSchema = z.object({
  closed_message: optionalText(300),
  default_prep_days: wholeNumber(0, 365),
  wedding_ready_days_before: wholeNumber(0, 60),
})
export type IntakeValues = z.input<typeof intakeSchema>

export const ordersOpenSchema = z.object({ open: z.boolean() })

// What the public form offers: the catalog, photo requests, or both (never neither).
export const intakeChannelSchema = z.object({
  channel: z.enum(["catalog", "photos"]),
  on: z.boolean(),
})

export const logoUploadSchema = z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp"]) })
export const logoSchema = z.object({ path: z.string().max(200) })
export const emptySchema = z.object({})

// ---------------------------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------------------------
export const companySchema = z
  .object({
    id: z.guid().nullable(),
    name: requiredText(80),
    notes: optionalText(300),
    is_active: z.boolean(),
    is_default: z.boolean(),
  })
  .refine((company) => !company.is_default || company.is_active, {
    path: ["is_default"],
    message: "الشركة الافتراضية يجب أن تكون مفعّلة.",
  })
export type CompanyValues = z.input<typeof companySchema>

// Why a fee cannot be saved, or null. Shared by the rate table and the schema.
export function feeProblem(fee: string, enabled: boolean): string | null {
  if (!enabled) return null
  if (!fee.trim()) return "أدخلي السعر"
  const value = parseAmount(fee)
  if (value === null) return FIELD_MESSAGES.amount
  return value > MAX_AMOUNT ? FIELD_MESSAGES.amountTooLarge : null
}

const rateRowSchema = z
  .object({
    wilaya_code: z.int().min(1).max(99),
    home_fee: z.string(),
    office_fee: z.string(),
    home_enabled: z.boolean(),
    office_enabled: z.boolean(),
  })
  .transform((row, ctx) => {
    const fee = (value: string, enabled: boolean, path: string) => {
      const problem = feeProblem(value, enabled)
      if (problem) ctx.addIssue({ code: "custom", path: [path], message: problem })
      // A switched-off fee is kept when it is a usable number.
      const number = parseAmount(value)
      return number !== null && number <= MAX_AMOUNT ? number : 0
    }
    return {
      ...row,
      home_fee: fee(row.home_fee, row.home_enabled, "home_fee"),
      office_fee: fee(row.office_fee, row.office_enabled, "office_fee"),
    }
  })

export const ratesSchema = z.object({
  companyId: z.guid(),
  rates: z.array(rateRowSchema).min(1).max(99),
})
export type RateRow = z.input<typeof rateRowSchema>

// ---------------------------------------------------------------------------------------------
// Wilayas and communes
// ---------------------------------------------------------------------------------------------
export const wilayaSchema = z.object({
  isNew: z.boolean(),
  code: wholeNumber(1, 99),
  name_ar: requiredText(80),
  name_latin: optionalText(80),
})
export type WilayaValues = z.input<typeof wilayaSchema>

export const wilayaCodeSchema = z.object({ code: z.int().min(1).max(99) })
export const wilayaToggleSchema = z.object({ code: z.int().min(1).max(99), active: z.boolean() })

// One name per line.
export const addCommunesSchema = z.object({
  wilaya_code: z.int().min(1).max(99),
  names: z.string().transform((value, ctx) => {
    const names = [...new Set(value.split("\n").map((name) => name.trim()).filter(Boolean))]
    const problem =
      names.length === 0
        ? FIELD_MESSAGES.required
        : names.length > 200
          ? "أضيفي 200 بلدية على الأكثر في كل مرة."
          : names.some((name) => name.length > 80)
            ? "اسم بلدية طويل جداً. اكتبي اسماً واحداً في كل سطر."
            : null
    if (problem) {
      ctx.addIssue({ code: "custom", message: problem })
      return z.NEVER
    }
    return names
  }),
})
export type AddCommunesValues = z.input<typeof addCommunesSchema>

export const communeSchema = z.object({
  id: z.int().positive(),
  name_ar: requiredText(80),
  name_latin: optionalText(80),
})
export type CommuneValues = z.input<typeof communeSchema>

export const communeIdSchema = z.object({ id: z.int().positive() })
export const communeToggleSchema = z.object({ id: z.int().positive(), active: z.boolean() })

// ---------------------------------------------------------------------------------------------
// WhatsApp message templates. Variables are filled when a message is sent from an order.
// ---------------------------------------------------------------------------------------------
// Templates created by the seed. Other screens may rely on their keys, so they can be
// switched off but not deleted.
export const BUILT_IN_TEMPLATE_KEYS: readonly string[] = [
  "order_received",
  "deposit_request",
  "order_confirmed",
  "order_ready",
  "order_shipped",
  "balance_reminder",
  "thank_you",
]

function unknownVariables(body: string): string[] {
  return [...new Set(body.match(/\{[^{}\n]*\}/g) ?? [])].filter(
    (token) => !Object.hasOwn(TEMPLATE_VARIABLES, token.slice(1, -1))
  )
}

export const templateSchema = z.object({
  id: z.guid().nullable(),
  name: requiredText(80),
  body: requiredText(2000).superRefine((body, ctx) => {
    const unknown = unknownVariables(body)
    if (unknown.length) {
      ctx.addIssue({
        code: "custom",
        message: `متغيّر غير معروف: ${unknown.join(" ")}. استعملي الأزرار لإدراج المتغيّرات.`,
      })
    }
  }),
  is_active: z.boolean(),
})
export type TemplateFormValues = z.input<typeof templateSchema>

// ---------------------------------------------------------------------------------------------
// Admins
// ---------------------------------------------------------------------------------------------
export const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "أدخلي البريد الإلكتروني.")
    .pipe(z.email("اكتبي بريداً إلكترونياً صحيحاً.")),
  display_name: optionalText(80),
})
export type InviteValues = z.input<typeof inviteSchema>

// The invited admin chooses a password (72 is the longest Supabase Auth accepts).
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "كلمة المرور 8 أحرف على الأقل.")
      .max(72, "كلمة المرور أطول من المسموح."),
    confirm: z.string().min(1, "أعيدي كتابة كلمة المرور."),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    message: "كلمتا المرور غير متطابقتين.",
  })
export type NewPasswordValues = z.input<typeof newPasswordSchema>
