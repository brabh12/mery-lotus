// The customer list's search and sort live in the address, so "back" and reloads keep them.
import { pageParam, param, type SearchParams } from "@/lib/admin/search-params"

export const CUSTOMER_PAGE_SIZE = 20

export const CUSTOMER_SORTS = ["recent", "orders", "paid", "name"] as const
export type CustomerSort = (typeof CUSTOMER_SORTS)[number]

export type CustomerFilters = {
  q: string // name or phone
  sort: CustomerSort
  page: number
}

export const NO_CUSTOMER_FILTERS: CustomerFilters = { q: "", sort: "recent", page: 1 }

// Anything the address bar can hold; unknown or broken values fall back to the defaults.
export function parseCustomerFilters(params: SearchParams): CustomerFilters {
  const sort = param(params, "sort") as CustomerSort

  return {
    q: param(params, "q").trim().slice(0, 80),
    sort: (CUSTOMER_SORTS as readonly string[]).includes(sort) ? sort : "recent",
    page: pageParam(params),
  }
}

export function customersHref(filters: Partial<CustomerFilters>): string {
  const merged = { ...NO_CUSTOMER_FILTERS, ...filters }
  const params = new URLSearchParams()
  if (merged.q) params.set("q", merged.q)
  if (merged.sort !== "recent") params.set("sort", merged.sort)
  if (merged.page > 1) params.set("page", String(merged.page))
  const query = params.toString()
  return query ? `/admin/customers?${query}` : "/admin/customers"
}
