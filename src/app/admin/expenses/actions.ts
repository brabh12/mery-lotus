"use server"

import { ActionError, adminAction } from "@/lib/admin/action"
import { nextSortOrder, saveSortOrder } from "@/lib/admin/reorder"
import { assertUploaded, createSignedUpload, removeFiles } from "@/lib/admin/storage"
import {
  expenseCategorySchema,
  expenseSchema,
  receiptUploadSchema,
} from "@/lib/schemas/expenses"
import { idSchema, reorderSchema, toggleSchema } from "@/lib/schemas/fields"

const revalidate = ["/admin/expenses"]
const RECEIPTS = "receipts"
const FOLDER = "expenses"

// ---------------------------------------------------------------------------------------------
// Receipts
// ---------------------------------------------------------------------------------------------
export async function createReceiptUpload(input: unknown) {
  return adminAction(receiptUploadSchema, input, ({ type }, { supabase }) =>
    createSignedUpload(supabase, RECEIPTS, FOLDER, type)
  )
}

// ---------------------------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------------------------
// The browser uploads a new receipt first, then sends its path here. A path is recorded only
// when the file reached the bucket. A replaced or removed receipt file is deleted after the save.
export async function saveExpense(input: unknown) {
  return adminAction(
    expenseSchema,
    input,
    async ({ id, is_new, receipt_path, ...fields }, { supabase }) => {
      let previous: string | null = null
      if (!is_new) {
        const { data: current } = await supabase
          .from("expenses")
          .select("receipt_path")
          .eq("id", id)
          .single()
          .throwOnError()
        previous = current.receipt_path
      }
      if (receipt_path && receipt_path !== previous) {
        await assertUploaded(supabase, RECEIPTS, FOLDER, receipt_path)
      }

      const row = { ...fields, receipt_path }
      if (is_new) {
        const { error } = await supabase.from("expenses").insert({ id, ...row })
        // The browser chose the id: a clash is a repeated submit of an expense already saved.
        if (error && error.code !== "23505") throw error
      } else {
        await supabase.from("expenses").update(row).eq("id", id).select("id").single().throwOnError()
      }

      if (previous && previous !== receipt_path) {
        await removeFiles(supabase, RECEIPTS, [previous])
      }
      return { id }
    },
    { revalidate }
  )
}

export async function deleteExpense(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const { data } = await supabase
        .from("expenses")
        .delete()
        .eq("id", id)
        .select("receipt_path")
        .single()
        .throwOnError()
      if (data.receipt_path) await removeFiles(supabase, RECEIPTS, [data.receipt_path])
    },
    { revalidate }
  )
}

// ---------------------------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------------------------
export async function saveExpenseCategory(input: unknown) {
  return adminAction(
    expenseCategorySchema,
    input,
    async ({ id, name }, { supabase }) => {
      if (id) {
        await supabase.from("expense_categories").update({ name }).eq("id", id).select("id").single().throwOnError()
        return
      }
      const sort_order = await nextSortOrder(supabase, "expense_categories")
      await supabase.from("expense_categories").insert({ name, sort_order }).throwOnError()
    },
    { revalidate }
  )
}

export async function setExpenseCategoryActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase
        .from("expense_categories")
        .update({ is_active: active })
        .eq("id", id)
        .select("id")
        .single()
        .throwOnError()
    },
    { revalidate }
  )
}

export async function reorderExpenseCategories(input: unknown) {
  return adminAction(
    reorderSchema,
    input,
    ({ ids }, { supabase }) => saveSortOrder(supabase, "expense_categories", ids),
    { revalidate }
  )
}

// Only an unused category can go; past expenses are grouped by category in the finance screens.
export async function deleteExpenseCategory(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const { count } = await supabase
        .from("expenses")
        .select("id", { count: "exact", head: true })
        .eq("category_id", id)
        .throwOnError()
      if (count) {
        throw new ActionError("في هذه الفئة مصاريف. أوقفيها بدلاً من حذفها.")
      }
      await supabase.from("expense_categories").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}
