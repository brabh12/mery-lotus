// Reading admin list filters from the address bar. Unknown or broken values become "" (or page 1),
// so a hand-edited link never reaches the database.
import { isCalendarDate } from "@/lib/schemas/fields"
import { isUuid } from "@/lib/utils"

export type SearchParams = Record<string, string | string[] | undefined>

export function param(params: SearchParams, key: string): string {
  const value = params[key]
  return (Array.isArray(value) ? value[0] : value) ?? ""
}

// A real calendar day between 2000 and 2099 ("2026-02-31" is refused), or "".
export function dayParam(params: SearchParams, key: string): string {
  const value = param(params, key)
  return value.startsWith("20") && isCalendarDate(value) ? value : ""
}

export function idParam(params: SearchParams, key: string): string {
  const value = param(params, key)
  return isUuid(value) ? value : ""
}

export function pageParam(params: SearchParams): number {
  const page = Number(param(params, "page"))
  return Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1
}
