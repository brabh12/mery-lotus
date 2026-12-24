import { TZDate } from "@date-fns/tz"
import { format as formatWithDateFns } from "date-fns"
import { arDZ } from "date-fns/locale"

// Every date shown or filtered in the app uses the shop's zone.
export const SHOP_TIME_ZONE = "Africa/Algiers"

// The only date formatter of the app.
// Date in the shop's time zone, month names as said in Algeria (جانفي), Western digits.
export function formatDate(value: Date | string | number, pattern = "d MMMM yyyy"): string {
  const timestamp =
    typeof value === "string" ? Date.parse(value) : value instanceof Date ? value.getTime() : value
  return formatWithDateFns(new TZDate(timestamp, SHOP_TIME_ZONE), pattern, { locale: arDZ })
}

// Today in the shop zone, "YYYY-MM-DD".
export function shopToday(): string {
  return formatDate(new Date(), "yyyy-MM-dd")
}

// Algeria keeps UTC+1 all year (no daylight saving).
export function shopInstant(date: string, time = "00:00"): string {
  return `${date}T${time}:00+01:00`
}

// When a payment dated `date` was received: today keeps the current time, an earlier day is noon.
export function paymentInstant(date: string): string {
  return date === shopToday() ? new Date().toISOString() : shopInstant(date, "12:00")
}

export const shopDate = (instant: string) => formatDate(instant, "yyyy-MM-dd")
export const shopTime = (instant: string) => formatDate(instant, "HH:mm")
