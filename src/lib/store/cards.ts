import { availability, isPromotionRunning, optionGroups, productPrice, type Availability } from "@/lib/order/pricing"
import { searchKey, stockText } from "@/lib/order/text"
import type { CatalogProduct } from "@/lib/rpc-types"

// What a product card and the shop filters need, priced on the server: the shop page sends this
// to the browser instead of the whole catalog.
export type ProductCardData = {
  code: number
  name: string
  category: string // id
  image: string | null // path
  price: number | null // null: priced on request
  oldPrice: number | null
  from: boolean // other options cost more
  offer: { label: string; ends: string | null } | null
  isBundle: boolean
  pieces: number // in a bundle
  isNew: boolean
  createdAt: number
  stock: Availability
  stockLine: string
  rating: CatalogProduct["rating"]
  search: string
}

const NEW_DAYS = 21

export function toCard(product: CatalogProduct, now: number): ProductCardData {
  // A group with several choices is required, so its cheapest choice is part of the price.
  const cheapest: string[] = []
  let from = false
  for (const [, options] of optionGroups(product)) {
    const deltas = options.map((option) => option.price_delta)
    if (options.length > 1) cheapest.push(options[deltas.indexOf(Math.min(...deltas))].id)
    from ||= options.length > 1 ? new Set(deltas).size > 1 : deltas[0] > 0
  }
  const price = productPrice(product, cheapest, now)
  const promotion = isPromotionRunning(product.promotion, now) ? product.promotion : null
  const stock = availability(product)
  const createdAt = Date.parse(product.created_at)

  return {
    code: product.code,
    name: product.name,
    category: product.category_id,
    image: product.images[0]?.path ?? null,
    price: price && price.price,
    oldPrice: oldPrice(product, price),
    from: price !== null && from,
    offer:
      promotion && price && price.price < price.listPrice
        ? {
            label: promotion.kind === "percent" ? `تخفيض ${promotion.value}%` : "تخفيض",
            ends: promotion.ends_at,
          }
        : null,
    isBundle: product.is_bundle,
    pieces: product.bundle_items.reduce((sum, item) => sum + item.qty, 0),
    isNew: now - createdAt < NEW_DAYS * 24 * 60 * 60 * 1000,
    createdAt,
    stock,
    stockLine:
      product.is_wedding && stock !== "ready"
        ? "تُحضَّر حسب موعد المناسبة"
        : stock === "sold_out"
          ? "نفدت هذه القطعة"
          : stockText(stock, product.prep_days),
    rating: product.rating,
    search: searchKey(`${product.name} ${product.bundle_items.map((item) => item.name).join(" ")}`),
  }
}

// The price to strike out: before the promotion, or the contents of a bundle bought one by one.
export function oldPrice(
  product: Pick<CatalogProduct, "bundle_value">,
  price: { price: number; listPrice: number } | null
): number | null {
  if (!price) return null
  const old = Math.max(price.listPrice, product.bundle_value ?? 0)
  return old > price.price ? old : null
}

// For the home page: photos first, and never two cards without a photo side by side.
export function arrange(cards: ProductCardData[], max: number): ProductCardData[] {
  const photos = cards.filter((card) => card.image).slice(0, max)
  const plain = cards.find((card) => !card.image)
  return plain && (photos.length === 0 || (photos.length < max && photos.length % 2 === 1))
    ? [...photos, plain]
    : photos
}
