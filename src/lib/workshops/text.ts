// Arabic wording for workshops. Client-safe. Nothing here computes money.
import { counter } from "@/lib/format"
import { formatDate } from "@/lib/format-date"

export const countBookings = counter({
  zero: "لا حجوزات بعد", one: "حجز واحد", two: "حجزان", few: "حجوزات", many: "حجزاً", other: "حجز",
})

// "السبت 12 ديسمبر 2026"
export const workshopDay = (instant: string) => formatDate(instant, "EEEE d MMMM yyyy")
