// Categories and products: one schema per form, used by the browser and the Server Action.
import * as z from "zod"

import { amount, optionalText, requiredText, wholeNumber } from "@/lib/schemas/fields"

export const MAX_PRODUCT_IMAGES = 8
export const MAX_OPTION_GROUPS = 10
export const MAX_OPTIONS_PER_GROUP = 30
export const MAX_BUNDLE_ITEMS = 20
export const MAX_STOCK = 100_000

export const categorySchema = z.object({
  id: z.guid().nullable(), // null for a new category
  name: requiredText(80),
  description: optionalText(300),
})
export type CategoryValues = z.input<typeof categorySchema>

const optionSchema = z.object({
  option_id: z.guid().nullable(),
  name: requiredText(80),
  price_delta: amount(),
  is_active: z.boolean(),
})

const optionGroupSchema = z.object({
  name: requiredText(60),
  options: z
    .array(optionSchema)
    .min(1, "أضيفي خياراً واحداً على الأقل أو احذفي المجموعة.")
    .max(MAX_OPTIONS_PER_GROUP),
})

// Duplicates are compared as the customer would read them.
function repeated(names: string[]): number[] {
  const seen = new Set<string>()
  return names.flatMap((name, index) => {
    if (seen.has(name)) return [index]
    seen.add(name)
    return []
  })
}

export const productSchema = z
  .object({
    id: z.guid().nullable(),
    name: requiredText(120),
    category_id: z.guid({ error: "اختاري الفئة." }),
    description: optionalText(2000),
    is_custom_quote: z.boolean(),
    base_price: amount(),
    prep_days: wholeNumber(0, 365),
    is_wedding: z.boolean(),
    is_active: z.boolean(),
    internal_notes: optionalText(2000),
    option_groups: z.array(optionGroupSchema).max(MAX_OPTION_GROUPS),
    has_stock: z.boolean(), // off: always made to order
    stock_qty: z.string(),
    // The count the form opened with. Orders move the stock meanwhile, so an untouched count is
    // not written back, and a changed one only replaces the count she was looking at.
    stock_was: z.int().min(0).nullable(),
    backorder: z.boolean(),
    is_bundle: z.boolean(),
    bundle_items: z
      .array(z.object({ product_id: z.guid(), qty: wholeNumber(1, 100) }))
      .max(MAX_BUNDLE_ITEMS, `الحد ${MAX_BUNDLE_ITEMS} منتجاً في العلبة.`),
  })
  .superRefine((product, ctx) => {
    if (product.has_stock && !product.is_custom_quote) {
      const count = wholeNumber(0, MAX_STOCK).safeParse(product.stock_qty)
      if (!count.success) {
        ctx.addIssue({ code: "custom", path: ["stock_qty"], message: count.error.issues[0].message })
      }
    }
    if (product.is_bundle && product.bundle_items.length === 0) {
      ctx.addIssue({ code: "custom", path: ["bundle_items"], message: "اختاري ما في العلبة." })
    }
  })
  .refine((p) => p?.is_custom_quote !== false || p.base_price !== 0, {
    path: ["base_price"],
    message: "أدخلي سعر المنتج، أو فعّلي «السعر حسب الطلب».",
    when: () => true, // show it together with the other errors
  })
  .superRefine((product, ctx) => {
    for (const index of repeated(product.option_groups.map((group) => group.name))) {
      ctx.addIssue({
        code: "custom",
        path: ["option_groups", index, "name"],
        message: "اسم هذه المجموعة مكرر.",
      })
    }
    product.option_groups.forEach((group, groupIndex) => {
      for (const index of repeated(group.options.map((option) => option.name))) {
        ctx.addIssue({
          code: "custom",
          path: ["option_groups", groupIndex, "options", index, "name"],
          message: "هذا الخيار مكرر في المجموعة.",
        })
      }
    })
  })
export type ProductValues = z.input<typeof productSchema>

// A quick count change from the product list. from: the count on screen.
export const stockSchema = z.object({
  id: z.guid(),
  from: z.int().min(0).max(MAX_STOCK),
  to: z.int().min(0).max(MAX_STOCK),
})

export const imageUploadSchema = z.object({
  productId: z.guid(),
  type: z.enum(["image/jpeg", "image/png", "image/webp"]),
})
export const addImageSchema = z.object({ productId: z.guid(), path: z.string().max(200) })
