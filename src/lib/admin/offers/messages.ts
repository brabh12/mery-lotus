// Ready-made ribbon texts (docs/tasks/16-storefront.md, "Announcement presets"). Client-safe.
import type { Coupon, OfferTargets, Promotion } from "@/lib/admin/offers/types"
import { discountedPrice } from "@/lib/admin/offers/price"
import { formatDZD } from "@/lib/format"
import { formatDate, shopDate } from "@/lib/format-date"
import { linkValue, MAX_ANNOUNCEMENT } from "@/lib/schemas/announcements"

export const dayAndMonth = (day: string) => formatDate(day, "d MMMM")

// The first text that fits the ribbon.
const fit = (...texts: string[]) =>
  texts.find((text) => text.length <= MAX_ANNOUNCEMENT) ?? texts[texts.length - 1].slice(0, MAX_ANNOUNCEMENT)

// `end`: last day, or "" when the offer has no end.
export function discountMessage(
  discount: Pick<Promotion, "kind" | "value" | "scope" | "category_id" | "product_ids">,
  end: string,
  targets: OfferTargets
): string {
  const until = end ? ` حتى ${dayAndMonth(end)}` : ""
  const name =
    discount.scope === "category"
      ? targets.categories.find((category) => category.id === discount.category_id)?.name
      : discount.product_ids.length === 1
        ? targets.products.find((product) => product.id === discount.product_ids[0])?.name
        : undefined
  const say = (what: string) =>
    discount.kind === "percent"
      ? `تخفيض ${discount.value}% على ${what}`
      : `${what} بسعر ${formatDZD(discount.value)}`
  const some = say("منتجات مختارة")
  return name ? fit(say(name) + until, some + until, some) : fit(some + until, some)
}

export function couponMessage(code: string, end: string): string {
  return end ? `استعملي الكود ${code} حتى ${dayAndMonth(end)}` : `استعملي الكود ${code} عند الطلب`
}

// Under an Instagram post or in a story. `site` is the shop's address.
export function couponInstagramText(
  coupon: Pick<Coupon, "code" | "kind" | "value" | "min_subtotal" | "ends_at">,
  site: string
): string {
  const value = coupon.kind === "percent" ? `${coupon.value}%` : formatDZD(coupon.value)
  return [
    `تخفيض ${value} على طلبيتكِ من متجر مريم.`,
    `اكتبي الكود عند الطلب: ${coupon.code}`,
    coupon.min_subtotal > 0 ? `للطلبيات ابتداءً من ${formatDZD(coupon.min_subtotal)}.` : "",
    coupon.ends_at ? `صالح حتى ${dayAndMonth(shopDate(coupon.ends_at))}.` : "",
    "لا يشمل المنتجات المخفّضة والعلب والتوصيل.",
    `للطلب: ${site}/shop`,
  ]
    .filter(Boolean)
    .join("\n")
}

// ---------------------------------------------------------------------------------------------
// Preset chips of the «إعلان جديد» sheet
// ---------------------------------------------------------------------------------------------
export type PresetBlanks = { occasion: string; date: string; duration: string }
export const NO_BLANKS: PresetBlanks = { occasion: "", date: "", duration: "" }

export type Preset = {
  id: string
  label: string
  link: string
  // The last day copied from the offer: "" for no end, undefined to leave the end alone.
  end?: string
  blanks?: (keyof PresetBlanks)[] // what she still has to fill in
  text: (target: string, blanks: PresetBlanks) => string
}

const kitName = (name: string) => (name.startsWith("علبة") ? name : `علبة ${name}`)

export function announcementPresets(
  targets: OfferTargets,
  promotions: Promotion[],
  coupons: Coupon[]
): Preset[] {
  const categories = targets.categories.filter((category) => category.is_active)
  const products = targets.products
    .filter((product) => product.is_active)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
  const categoryOf = (match: (product: OfferTargets["products"][number]) => boolean) =>
    products
      .filter(match)
      .map((product) => categories.find((category) => category.id === product.category_id))
      .find((category) => category !== undefined)

  const presets: Preset[] = []

  const newest = categoryOf(() => true) ?? categories[0]
  if (newest) {
    presets.push({
      id: "collection",
      label: "تشكيلة جديدة",
      link: linkValue("category", newest.id),
      text: (target) => fit(`وصلت تشكيلة ${target} الجديدة`, "وصلت تشكيلة جديدة"),
    })
  }

  // Only while a real one runs: the text never promises a discount that does not exist.
  for (const promotion of promotions.filter((entry) => entry.state === "running").slice(0, 3)) {
    const end = promotion.ends_at ? shopDate(promotion.ends_at) : ""
    presets.push({
      id: `discount-${promotion.id}`,
      label: promotion.name,
      link: "offers",
      end,
      text: () => discountMessage(promotion, end, targets),
    })
  }
  for (const coupon of coupons.filter((entry) => entry.state === "running").slice(0, 3)) {
    const end = coupon.ends_at ? shopDate(coupon.ends_at) : ""
    presets.push({
      id: `coupon-${coupon.id}`,
      label: `الكود ${coupon.code}`,
      link: "offers",
      end,
      text: () => couponMessage(coupon.code, end),
    })
  }

  const bundle = products.find((product) => product.is_bundle)
  if (bundle) {
    presets.push({
      id: "bundle",
      label: "علبة بسعر خاص",
      link: linkValue("product", bundle.id),
      text: (target) => {
        const product = targets.products.find((entry) => entry.name === target) ?? bundle
        const price = promotions
          .filter((entry) => entry.state === "running" && entry.product_ids.includes(product.id))
          .reduce((low, entry) => Math.min(low, discountedPrice(product.base_price, entry)), product.base_price)
        return fit(`${kitName(product.name)} بسعر ${formatDZD(price)}`, `علبة بسعر ${formatDZD(price)}`)
      },
    })
  }

  if (newest) {
    presets.push({
      id: "deadline",
      label: "آخر موعد للطلب",
      link: linkValue("category", newest.id),
      blanks: ["occasion", "date"],
      text: (_, { occasion, date }) =>
        `آخر موعد للطلب قبل ${occasion.trim() || "{المناسبة}"}: ${date ? dayAndMonth(date) : "{التاريخ}"}`,
    })
  }

  const wedding = categoryOf((product) => product.is_wedding)
  if (wedding) {
    presets.push({
      id: "wedding",
      label: "توزيعات العروس",
      link: linkValue("category", wedding.id),
      blanks: ["duration"],
      text: (_, { duration }) =>
        `توزيعات العروس: احجزي موعدكِ قبل ${duration.trim() || "{المدة}"} من المناسبة`,
    })
  }
  return presets
}

// "category:<id>" → the name customers know; "" for a page without a target.
export function linkTargetName(link: string, targets: OfferTargets): string {
  const [kind, id] = link.split(":")
  if (kind === "category") return targets.categories.find((entry) => entry.id === id)?.name ?? ""
  if (kind === "product") return targets.products.find((entry) => entry.id === id)?.name ?? ""
  if (kind === "workshop") return targets.workshops.find((entry) => entry.id === id)?.title ?? ""
  return ""
}
