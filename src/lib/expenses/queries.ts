import "server-only"

import type { AdminContext } from "@/lib/admin/action"
import { EXPENSE_LIST_LIMIT, searchTerm, type ExpenseFilters } from "@/lib/expenses/filters"

export type ExpenseRecord = {
  id: string
  date: string // "YYYY-MM-DD"
  amount: number
  category_id: string
  category_name: string
  supplier: string | null
  note: string | null
  receipt_path: string | null
  workshop_id: string | null
  workshop_title: string | null
}

// Newest first, at most EXPENSE_LIST_LIMIT rows: the page says so when the limit is reached.
export async function loadExpenses(
  supabase: AdminContext["supabase"],
  filters: ExpenseFilters
): Promise<ExpenseRecord[]> {
  let query = supabase
    .from("expenses")
    .select(
      "id, expense_date, amount, supplier, note, receipt_path, category_id, workshop_id, expense_categories(name), workshops(title)"
    )

  if (filters.category) query = query.eq("category_id", filters.category)
  if (filters.from) query = query.gte("expense_date", filters.from)
  if (filters.to) query = query.lte("expense_date", filters.to)
  const term = searchTerm(filters.q)
  if (term) query = query.or(`supplier.ilike.%${term}%,note.ilike.%${term}%`)

  const { data } = await query
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(EXPENSE_LIST_LIMIT)
    .throwOnError()

  return data.map((row) => ({
    id: row.id,
    date: row.expense_date,
    amount: row.amount,
    category_id: row.category_id,
    category_name: row.expense_categories?.name ?? "",
    supplier: row.supplier,
    note: row.note,
    receipt_path: row.receipt_path,
    workshop_id: row.workshop_id,
    workshop_title: row.workshops?.title ?? null,
  }))
}
