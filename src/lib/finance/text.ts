// Arabic wording and formatting for the finance screens. Nothing here computes money.
import { counter } from "@/lib/format"

const percent = new Intl.NumberFormat("ar-DZ", {
  numberingSystem: "latn",
  maximumFractionDigits: 1,
})

// Takes the percentage as the database returns it (38.4). Show it inside <bdi dir="ltr">.
export function formatPct(value: number): string {
  return `${percent.format(value)}%`
}

export const countPayments = counter({
  zero: "لا دفعات", one: "دفعة واحدة", two: "دفعتان", few: "دفعات", many: "دفعة",
})

export const countSeats = counter({
  one: "مقعد واحد", two: "مقعدان", few: "مقاعد", many: "مقعداً", other: "مقعد",
})
