// Small Arabic text helpers of the order form, also used by the admin screens. Client-safe.
import { counter, toWesternDigits } from "@/lib/format"
import type { Availability } from "@/lib/order/pricing"

export const countPieces = counter({ one: "قطعة واحدة", two: "قطعتان", few: "قطع", many: "قطعة" })

// After a noun or an object verb: «مجموع قطعتين»، «تضم قطعتين».
export const ofPieces = (count: number) => (count === 2 ? "قطعتين" : countPieces(count))

export const countDays = counter({ one: "يوم واحد", two: "يومان", few: "أيام", many: "يوماً" })

// When a line can leave, in a few words.
export function stockText(stock: Availability, prepDays: number): string {
  if (stock === "ready") return "جاهزة للإرسال"
  if (stock === "sold_out") return "الكمية المطلوبة غير متوفرة"
  return `مدة التحضير: ${countDays(prepDays)}`
}

const day = new Intl.DateTimeFormat("ar-DZ", {
  day: "numeric",
  month: "long",
  year: "numeric",
  numberingSystem: "latn",
  timeZone: "UTC",
})

// "2027-01-07" -> "7 جانفي 2027", without date-fns (kept out of the cart's first chunk).
export const dayText = (date: string) => day.format(new Date(`${date}T00:00:00Z`))

// Search key for Arabic names: ignores diacritics, hamza forms, ta marbuta and a leading "ال".
export function searchKey(value: string): string {
  return toWesternDigits(value)
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/(^|\s)ال/g, "$1")
    .trim()
}
