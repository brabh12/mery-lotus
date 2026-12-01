// DISPLAY ONLY. These mirror create_order so the customer sees a live preview; the database
// recomputes every amount from its own prices, and the success page shows what it returned.
import type { OrderLineValues } from "@/lib/schemas/order"
import type { CatalogOption, CatalogProduct, PublicCatalog } from "@/lib/rpc-types"

export type CartLine = {
  key: string
  index: number
  product: CatalogProduct
  options: CatalogOption[]
  qty: number
  unitPrice: number | null // null: priced later (custom quote)
  total: number | null
}

export type Cart = {
  lines: CartLine[]
  count: number
  subtotal: number
  hasQuote: boolean
  hasPriced: boolean
  isWedding: boolean
  maxPrepDays: number
  hasPhotoRequest: boolean
}

export function lineKey(line: { product_id: string; option_ids: string[] }): string {
  return `${line.product_id}:${[...line.option_ids].sort().join(",")}`
}

export function unitPrice(product: CatalogProduct, optionIds: string[]): number | null {
  if (product.is_custom_quote || product.base_price === null) return null
  return product.options
    .filter((option) => optionIds.includes(option.id))
    .reduce((sum, option) => sum + option.price_delta, product.base_price)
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

export function buildCart(lines: OrderLineValues[], products: CatalogProduct[]): Cart {
  const cart: Cart = {
    lines: [],
    count: 0,
    subtotal: 0,
    hasQuote: false,
    hasPriced: false,
    isWedding: false,
    maxPrepDays: 0,
    hasPhotoRequest: false,
  }
  lines.forEach((line, index) => {
    const product = products.find((p) => p.id === line.product_id)
    if (!product) return
    const unit = unitPrice(product, line.option_ids)
    const total = unit === null ? null : unit * line.qty
    cart.lines.push({
      key: lineKey(line),
      index,
      product,
      options: product.options.filter((o) => line.option_ids.includes(o.id)),
      qty: line.qty,
      unitPrice: unit,
      total,
    })
    cart.count += line.qty
    cart.subtotal += total ?? 0
    cart.hasQuote ||= unit === null
    cart.hasPriced ||= unit !== null
    cart.isWedding ||= product.is_wedding
    cart.maxPrepDays = Math.max(cart.maxPrepDays, product.prep_days)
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
    hasPhotoRequest: true,
    maxPrepDays: Math.max(cart.maxPrepDays, settings.default_prep_days),
  }
}

export function estimateDeposit(settings: Settings, cart: Cart): number {
  const due =
    !cart.hasQuote &&
    settings.deposit_percent > 0 &&
    (cart.subtotal >= settings.deposit_min_subtotal ||
      (cart.isWedding && settings.deposit_always_wedding))
  // Rounded up to the dinar with integer arithmetic, as in the database.
  if (!due) return 0
  const scaled = cart.subtotal * settings.deposit_percent + 99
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
