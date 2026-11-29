// Expenses and their categories: one schema per form, used by the browser and the Server Action.
import * as z from "zod"

import { amount, calendarDate, optionalText, requiredText } from "@/lib/schemas/fields"

export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024

export const expenseSchema = z.object({
  id: z.guid(), // chosen by the browser for a new expense, so a repeated submit saves it once
  is_new: z.boolean(),
  expense_date: calendarDate("اختاري تاريخ المصروف."),
  category_id: z.guid({ error: "اختاري الفئة." }),
  amount: amount().refine((value) => value > 0, "أدخلي مبلغ المصروف بالدينار."),
  supplier: optionalText(120),
  note: optionalText(500),
  // "" from the form means no workshop.
  workshop_id: z.union([z.guid(), z.literal("")]).transform((value) => value || null),
  receipt_path: z.string().max(200).nullable(), // path in the receipts bucket
})
export type ExpenseValues = z.input<typeof expenseSchema>

export const expenseCategorySchema = z.object({
  id: z.guid().nullable(), // null for a new category
  name: requiredText(80),
})
export type ExpenseCategoryValues = z.input<typeof expenseCategorySchema>

export const receiptUploadSchema = z.object({ type: z.enum(RECEIPT_TYPES) })
