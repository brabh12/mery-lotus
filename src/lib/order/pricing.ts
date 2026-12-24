// DISPLAY ONLY. These mirror create_order so the customer sees a live preview; the database
// recomputes every amount from its own prices, and the success page shows what it returned.
import type { OrderLineValues } from "@/lib/schemas/order"
import type { CatalogOption, CatalogProduct, CatalogPromotion, PublicCatalog } from "@/lib/rpc-types"

export type CartLine = {
  key: string
  index: number
  product: CatalogProduct
  options: CatalogOption[]
  qty: number
  unitPrice: number | null // null: priced later (custom quote)
  listPrice: number | null // the unit price before its promotion; null when not reduced
  promotionName: string | null
  total: number | null
  stock: Availability
  left: number | null // ready pieces this line can take (after the lines above); null: no count
}

export type Cart = {
  lines: CartLine[]
  count: number
  subtotal: number
  hasQuote: boolean
  hasPriced: boolean
  isWedding: boolean
  maxPrepDays: number // 0 when every line is ready
  hasReady: boolean
  hasMade: boolean // something still has to be made
  hasPhotoRequest: boolean
}

export function lineKey(line: { product_id: string; option_ids: string[] }): string {
  return `${line.product_id}:${[...line.option_ids].sort().join(",")}`
}

// Running until its end. The catalog only carries promotions that have already started.
export function isPromotionRunning(
  promotion: CatalogPromotion | null | undefined, // undefined: a catalog cached before promotions
  now: number = Date.now()
): promotion is CatalogPromotion {
  return !!promotion && (promotion.ends_at === null || now < Date.parse(promotion.ends_at))
}

// Unit price with these options. listPrice is the price without the promotion: strike it out only
// when it is higher than price. null: priced on request.
// In a component pass useNow() as `now`: a prerendered page cannot read the clock.
export function productPrice(
  product: Pick<CatalogProduct, "is_custom_quote" | "base_price" | "options" | "promotion">,
  optionIds: string[],
  now: number = Date.now()
): { price: number; listPrice: number } | null {
  if (product.is_custom_quote || product.base_price === null) return null
  const deltas = product.options
    .filter((option) => optionIds.includes(option.id))
    .reduce((sum, option) => sum + option.price_delta, 0)
  const listPrice = product.base_price + deltas
  const { promotion } = product
  if (!isPromotionRunning(promotion, now)) return { price: listPrice, listPrice }
  const cut = listPrice * promotion.value
  const price =
    promotion.kind === "percent"
      ? listPrice - (cut - (cut % 100)) / 100 // integer division, as in the database
      : promotion.value + deltas
  return { price: Math.min(price, listPrice), listPrice }
}

// What this option adds to the price shown: a percentage also reduces it.
export function optionPrice(product: CatalogProduct, optionId: string, now: number): number {
  const price = (ids: string[]) => productPrice(product, ids, now)?.price ?? 0
  return price([optionId]) - price([])
}

export type Availability = "ready" | "made" | "backorder" | "sold_out"

// ready: the pieces exist. made: always made to order. backorder: the ready pieces do not cover
// `qty`, so it is made to order. sold_out: they do not, and it is not made again.
export function availability(
  product: Pick<CatalogProduct, "stock_qty" | "backorder">,
  qty = 1
): Availability {
  if (product.stock_qty == null) return "made" // undefined: a catalog cached before stock
  if (qty <= product.stock_qty) return "ready"
  return product.backorder ? "backorder" : "sold_out"
}

// Options or wedding details must be chosen in the sheet.
export function needsSheet(product: CatalogProduct): boolean {
  return product.is_wedding || product.options.length > 0
}

// Groups in catalog order, for the option chips.
export function optionGroups(product: CatalogProduct): [string, CatalogOption[]][] {
  const groups = new Map<string, CatalogOption[]>()
  for (const option of product.options) {
    groups.set(option.group_name, [...(groups.get(option.group_name) ?? []), option])
  }
  return [...groups]
}

// Drops lines whose product or options left the catalog (stale draft, product switched off).
export function pruneLines(lines: OrderLineValues[], products: CatalogProduct[]): OrderLineValues[] {
  return lines.filter((line) => {
    const product = products.find((p) => p.id === line.product_id)
    return product && line.option_ids.every((id) => product.options.some((o) => o.id === id))
  })
}

export function buildCart(
  lines: OrderLineValues[],
  products: CatalogProduct[],
  now: number = Date.now()
): Cart {
  const cart: Cart = {
    lines: [],
    count: 0,
    subtotal: 0,
    hasQuote: false,
    hasPriced: false,
    isWedding: false,
    maxPrepDays: 0,
    hasReady: false,
    hasMade: false,
    hasPhotoRequest: false,
  }
  // Lines of one product share its ready pieces: each takes all it needs, or none.
  const stock = new Map<string, number>()
  lines.forEach((line, index) => {
    const product = products.find((p) => p.id === line.product_id)
    if (!product) return
    const price = productPrice(product, line.option_ids, now)
    const total = price && price.price * line.qty
    const left = stock.get(product.id) ?? product.stock_qty ?? null
    const state = availability({ ...product, stock_qty: left }, line.qty)
    if (left !== null) stock.set(product.id, state === "ready" ? left - line.qty : left)
    const reduced = price !== null && price.price < price.listPrice
    cart.lines.push({
      key: lineKey(line),
      index,
      product,
      options: product.options.filter((o) => line.option_ids.includes(o.id)),
      qty: line.qty,
      unitPrice: price && price.price,
      listPrice: reduced ? price.listPrice : null,
      promotionName: reduced ? (product.promotion?.name ?? null) : null,
      total,
      stock: state,
      left,
    })
    cart.count += line.qty
    cart.subtotal += total ?? 0
    cart.hasQuote ||= price === null
    cart.hasPriced ||= price !== null
    cart.isWedding ||= product.is_wedding
    cart.hasReady ||= state === "ready"
    cart.hasMade ||= state !== "ready"
    if (state !== "ready") cart.maxPrepDays = Math.max(cart.maxPrepDays, product.prep_days)
  })
  return cart
}

type Settings = NonNullable<PublicCatalog["settings"]>

// A photo request counts as one piece priced later (create_order adds it as a free quote line
// ready after the shop's default preparation time).
export function withPhotoRequest(cart: Cart, active: boolean, settings: Settings): Cart {
  if (!active) return cart
  return {
    ...cart,
    count: cart.count + 1,
    hasQuote: true,
    hasMade: true,
    hasPhotoRequest: true,
    maxPrepDays: Math.max(cart.maxPrepDays, settings.default_prep_days),
  }
}

// On the products after the coupon, delivery excluded.
export function estimateDeposit(settings: Settings, cart: Cart, discount = 0): number {
  const base = cart.subtotal - discount
  const due =
    !cart.hasQuote &&
    settings.deposit_percent > 0 &&
    (base >= settings.deposit_min_subtotal ||
      (cart.isWedding && settings.deposit_always_wedding))
  // Rounded up to the dinar with integer arithmetic, as in the database.
  if (!due) return 0
  const scaled = base * settings.deposit_percent + 99
  return (scaled - (scaled % 100)) / 100
}

// Calendar arithmetic on "YYYY-MM-DD" strings (UTC, so no time zone can shift the day).
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function estimateReadyDate(
  today: string,
  settings: Settings,
  cart: Cart,
  eventDate: string
): string | null {
  if (!cart.isWedding) return addDays(today, cart.maxPrepDays)
  if (!eventDate) return null
  const ready = addDays(eventDate, -settings.wedding_ready_days_before)
  return ready > today ? ready : today
}
