// Arabic wording helpers for the admin order screens.
import { counter } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { countDays } from "@/lib/order/text"

export const countOrders = counter({
  zero: "لا طلبيات", one: "طلبية واحدة", two: "طلبيتان", few: "طلبيات", many: "طلبية",
})

// "اليوم", "غداً", "بعد 5 أيام", "متأخرة بيومين"
export function relativeDay(days: number): string {
  if (days === 0) return "اليوم"
  if (days === 1) return "غداً"
  if (days === -1) return "أمس"
  const n = Math.abs(days)
  // After a preposition the dual takes ـين.
  const span = n === 2 ? "يومين" : countDays(n)
  return days > 0 ? `بعد ${span}` : `منذ ${span}`
}

// "14 ديسمبر", with the year only when it differs from today's.
export function shortDate(value: string, today: string): string {
  const sameYear = formatDate(value, "yyyy") === today.slice(0, 4)
  return formatDate(value, sameYear ? "d MMMM" : "d MMMM yyyy")
}

// Keeps a phone number, reference or Latin code left-to-right inside Arabic plain text.
export function ltr(value: string): string {
  return `⁦${value}⁩`
}
