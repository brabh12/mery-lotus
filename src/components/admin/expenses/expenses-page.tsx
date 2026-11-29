import "server-only"

import { ExpensesScreen } from "@/components/admin/expenses/expenses-screen"
import type { ExpenseMonth } from "@/components/admin/expenses/expense-row"
import type { SearchParams } from "@/lib/admin/search-params"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDate, shopToday } from "@/lib/format-date"
import { EXPENSE_LIST_LIMIT, parseExpenseFilters } from "@/lib/expenses/filters"
import { loadExpenses } from "@/lib/expenses/queries"

// Everything the expenses screen shows, loaded once per request. Both /admin/expenses and
// /admin/expenses/new render it; the second one opens the add form.
export async function ExpensesPageContent({
  searchParams,
  initialNew,
}: {
  searchParams: Promise<SearchParams>
  initialNew: boolean
}) {
  const { supabase } = await requireAdmin()
  const filters = parseExpenseFilters(await searchParams)

  const today = shopToday()
  const [year, month] = today.split("-").map(Number)
  const monthStart = `${today.slice(0, 7)}-01`
  const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) // last day

  const [expenses, categories, workshops, thisMonth] = await Promise.all([
    loadExpenses(supabase, filters),
    supabase
      .from("expense_categories")
      .select("id, name, is_active, expenses(count)")
      .order("sort_order")
      .order("name")
      .throwOnError(),
    supabase
      .from("workshops")
      .select("id, title")
      .order("starts_at", { ascending: false })
      .limit(100)
      .throwOnError(),
    supabase
      .from("expenses")
      .select("amount")
      .gte("expense_date", monthStart)
      .lte("expense_date", monthEnd)
      .throwOnError(),
  ])

  // Rows arrive newest first, so each month's rows are already in order.
  const groups: ExpenseMonth[] = []
  for (const expense of expenses) {
    const key = expense.date.slice(0, 7)
    let group = groups.find((candidate) => candidate.key === key)
    if (!group) {
      group = { key, label: formatDate(`${key}-01`, "MMMM yyyy"), total: 0, rows: [] }
      groups.push(group)
    }
    group.rows.push(expense)
    group.total += expense.amount
  }

  const shownTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0)

  return (
    <ExpensesScreen
      groups={groups}
      shownCount={expenses.length}
      shownTotal={shownTotal}
      monthLabel={formatDate(monthStart, "MMMM yyyy")}
      monthTotal={thisMonth.data.reduce((sum, row) => sum + row.amount, 0)}
      monthCount={thisMonth.data.length}
      categories={categories.data.map((category) => ({
        id: category.id,
        name: category.name,
        active: category.is_active,
        expenses: category.expenses[0]?.count ?? 0,
      }))}
      workshops={workshops.data.map((workshop) => ({ id: workshop.id, title: workshop.title }))}
      filters={filters}
      truncated={expenses.length >= EXPENSE_LIST_LIMIT}
      initialNew={initialNew}
    />
  )
}
