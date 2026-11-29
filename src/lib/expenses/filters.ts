// The expense list's filters live in the address, so "back" and reloads keep them.
import { dayParam, idParam, param, type SearchParams } from "@/lib/admin/search-params"

export const EXPENSE_LIST_LIMIT = 500

export type ExpenseFilters = {
  q: string // matches supplier or note
  category: string // id or ""
  from: string // "YYYY-MM-DD" or ""
  to: string
}

// Anything the address bar can hold; unknown or broken values are ignored.
export function parseExpenseFilters(params: SearchParams): ExpenseFilters {
  let from = dayParam(params, "from")
  let to = dayParam(params, "to")
  if (from && to && from > to) [from, to] = [to, from]

  return { q: param(params, "q").slice(0, 80), category: idParam(params, "category"), from, to }
}

export function hasExpenseFilters(filters: ExpenseFilters): boolean {
  return Boolean(filters.q || filters.category || filters.from || filters.to)
}

// Characters that would change the search pattern (PostgREST filter syntax, LIKE wildcards)
// are dropped; letters, digits, spaces and a few punctuation marks stay.
export function searchTerm(q: string): string {
  return q.replace(/[^\p{L}\p{N} .-]/gu, "").trim()
}
