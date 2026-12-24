// Arabic wording of the store. Client-safe.
import { counter } from "@/lib/format"

export const countProducts = counter({ one: "منتج واحد", two: "منتجان", few: "منتجات", many: "منتجاً", other: "منتج" })
export const countReviews = counter({ one: "رأي واحد", two: "رأيان", few: "آراء", many: "رأياً", other: "رأي" })
export const countWilayas = counter({ one: "ولاية واحدة", two: "ولايتين", few: "ولايات", many: "ولاية" })

const day = new Intl.DateTimeFormat("ar-DZ", {
  weekday: "long",
  day: "numeric",
  month: "long",
  numberingSystem: "latn",
  timeZone: "Africa/Algiers",
})

// "الخميس 7 جانفي": the day an offer ends, in the shop's zone. An offer that ends at midnight
// ends with the day before it.
export const endDay = (instant: string) => day.format(Date.parse(instant) - 1000).replace("،", "")

// The «العربون» sentence is only true for priced lines that reach the owner's threshold.
type DepositSettings = {
  deposit_percent: number
  deposit_min_subtotal: number
  deposit_always_wedding: boolean
}
export const depositApplies = (settings: DepositSettings, subtotal: number, isWedding: boolean) =>
  settings.deposit_percent > 0 &&
  (subtotal >= settings.deposit_min_subtotal || (isWedding && settings.deposit_always_wedding))
