// Small Arabic text helpers of the order form, also used by the admin screens. Client-safe.
import { counter, toWesternDigits } from "@/lib/format"

export const countPieces = counter({ one: "قطعة واحدة", two: "قطعتان", few: "قطع", many: "قطعة" })

export const countDays = counter({ one: "يوم واحد", two: "يومان", few: "أيام", many: "يوماً" })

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
