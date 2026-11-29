// The order list's filters live in the address, so "back" and reloads keep them.
import { dayParam, idParam, pageParam, param, type SearchParams } from "@/lib/admin/search-params"
import { isOrderStatus } from "@/lib/orders/status"
import type { OrderStatus } from "@/lib/rpc-types"

export const PAGE_SIZE = 20

export type OrderFilters = {
  status: OrderStatus | null
  q: string
  dateField: "created" | "due"
  from: string // "YYYY-MM-DD" or ""
  to: string
  category: string // id or ""
  wedding: boolean
  overdue: boolean
  page: number
}

export const NO_FILTERS: OrderFilters = {
  status: null,
  q: "",
  dateField: "created",
  from: "",
  to: "",
  category: "",
  wedding: false,
  overdue: false,
  page: 1,
}

// Anything the address bar can hold; unknown or broken values are ignored.
export function parseFilters(params: SearchParams): OrderFilters {
  const one = (key: string) => param(params, key)
  const status = one("status")
  let from = dayParam(params, "from")
  let to = dayParam(params, "to")
  if (from && to && from > to) [from, to] = [to, from]

  return {
    status: isOrderStatus(status) ? status : null,
    q: one("q").slice(0, 80),
    dateField: one("by") === "due" ? "due" : "created",
    from,
    to,
    category: idParam(params, "category"),
    wedding: one("wedding") === "1",
    overdue: one("overdue") === "1",
    page: pageParam(params),
  }
}

export function ordersHref(filters: OrderFilters): string {
  const query = new URLSearchParams()
  if (filters.status) query.set("status", filters.status)
  if (filters.q.trim()) query.set("q", filters.q.trim())
  if (filters.from) query.set("from", filters.from)
  if (filters.to) query.set("to", filters.to)
  if ((filters.from || filters.to) && filters.dateField === "due") query.set("by", "due")
  if (filters.category) query.set("category", filters.category)
  if (filters.wedding) query.set("wedding", "1")
  if (filters.overdue) query.set("overdue", "1")
  if (filters.page > 1) query.set("page", String(filters.page))
  const text = query.toString()
  return text ? `/admin/orders?${text}` : "/admin/orders"
}

// Filters set through the filter sheet (the status tabs and the search box show themselves).
export function sheetFilterCount(filters: OrderFilters): number {
  return [filters.from || filters.to, filters.category, filters.wedding, filters.overdue].filter(
    Boolean
  ).length
}
