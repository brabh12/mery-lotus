// DISPLAY ONLY: the price after a discount, as the database computes it (task 16, "promotions").
export type Discount = { kind: "percent" | "fixed_price"; value: number }

export function discountedPrice(price: number, { kind, value }: Discount): number {
  if (kind === "fixed_price") return Math.min(price, value)
  const scaled = price * value
  return price - (scaled - (scaled % 100)) / 100
}

export type RunningPromotion = Discount & {
  name: string
  scope: "products" | "category"
  category_id: string | null
  product_ids: string[]
  ends_at: string | null
}

// The one promotion the database applies to a product (_product_promotion): the lowest price
// wins; at equal prices a percentage first, then the one that lasts longest.
export function bestPromotion(
  product: { id: string; category_id: string; base_price: number; is_custom_quote: boolean; is_bundle: boolean },
  running: RunningPromotion[]
): RunningPromotion | null {
  if (product.is_custom_quote) return null
  const end = (entry: RunningPromotion) => (entry.ends_at ? Date.parse(entry.ends_at) : Infinity)
  const [best] = running
    .filter((entry) =>
      entry.scope === "category"
        ? entry.category_id === product.category_id && !product.is_bundle
        : entry.product_ids.includes(product.id)
    )
    .filter((entry) => entry.kind === "percent" || entry.value < product.base_price)
    .sort(
      (a, b) =>
        discountedPrice(product.base_price, a) - discountedPrice(product.base_price, b) ||
        Number(b.kind === "percent") - Number(a.kind === "percent") ||
        b.value - a.value ||
        (end(b) === end(a) ? 0 : end(b) - end(a))
    )
  return best ?? null
}

// Whole percent, rounded down.
export function reductionPercent(before: number, after: number): number {
  return before > 0 ? Math.floor(((before - after) * 100) / before) : 0
}
