// The finance period lives in the address, so "back", reloads and drill-down links keep it.
// Dates are "YYYY-MM-DD" in the shop zone; both ends are inclusive, like the finance RPCs.
import { dayParam, param, type SearchParams } from "@/lib/admin/search-params"
import { formatDate } from "@/lib/format-date"
import { addDays } from "@/lib/order/pricing"

export const PERIOD_PRESETS = [
  { key: "month", label: "هذا الشهر" },
  { key: "last-month", label: "الشهر الماضي" },
  { key: "year", label: "هذه السنة" },
  { key: "custom", label: "فترة محددة" },
] as const

export type PeriodKey = (typeof PERIOD_PRESETS)[number]["key"]

export type DateRange = { from: string; to: string }
export type Period = DateRange & { key: PeriodKey }

// finance_* refuse longer ranges (ML_INVALID_RANGE).
const MAX_SPAN_DAYS = 3660
const DAY = 86_400_000

const iso = (time: number) => new Date(time).toISOString().slice(0, 10)

// Month arithmetic on plain dates: offset 0 is the month of `day`, -1 the one before.
export function monthRange(day: string, offset = 0): DateRange {
  const year = Number(day.slice(0, 4))
  const month = Number(day.slice(5, 7)) - 1 + offset
  return {
    from: iso(Date.UTC(year, month, 1)),
    to: iso(Date.UTC(year, month + 1, 0)),
  }
}

// Anything the address bar can hold; unknown or broken values fall back to the current month.
export function parsePeriod(params: SearchParams, today: string): Period {
  const key = PERIOD_PRESETS.find((preset) => preset.key === param(params, "period"))?.key ?? "month"

  if (key === "month") return { key, ...monthRange(today) }
  if (key === "last-month") return { key, ...monthRange(today, -1) }
  if (key === "year") {
    const year = today.slice(0, 4)
    return { key, from: `${year}-01-01`, to: `${year}-12-31` }
  }

  let from = dayParam(params, "from") || monthRange(today).from
  let to = dayParam(params, "to") || today
  if (from > to) [from, to] = [to, from]
  if (Date.parse(to) - Date.parse(from) > MAX_SPAN_DAYS * DAY) from = addDays(to, -MAX_SPAN_DAYS)
  return { key, from, to }
}

export function periodQuery(period: Period): Record<string, string> {
  return period.key === "custom"
    ? { period: period.key, from: period.from, to: period.to }
    : period.key === "month"
      ? {}
      : { period: period.key }
}

export function financeHref(
  path: "" | "/income" | "/delivered" | "/outstanding" | "/profit",
  period: Period,
  extra: Record<string, string> = {}
): string {
  const query = new URLSearchParams({ ...periodQuery(period), ...extra }).toString()
  return `/admin/finance${path}${query ? `?${query}` : ""}`
}

// The expense list takes explicit dates.
export function expensesHref(range: DateRange, category?: string): string {
  const query = new URLSearchParams({ from: range.from, to: range.to })
  if (category) query.set("category", category)
  return `/admin/expenses?${query}`
}

// "نوفمبر 2026", "سنة 2026", "من 1 نوفمبر 2026 إلى 15 نوفمبر 2026"
export function periodLabel(period: Period): string {
  if (period.key === "month" || period.key === "last-month") {
    return formatDate(period.from, "MMMM yyyy")
  }
  if (period.key === "year") return `سنة ${period.from.slice(0, 4)}`
  if (period.from === period.to) return formatDate(period.from)
  return `من ${formatDate(period.from)} إلى ${formatDate(period.to)}`
}
