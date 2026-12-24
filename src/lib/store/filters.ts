// The shop's filters live in the address. Client-safe.
import { searchKey } from "@/lib/order/text"
import type { ProductCardData } from "@/lib/store/cards"

export const SORTS = {
  new: "الأحدث أولاً",
  low: "السعر من الأقل",
  high: "السعر من الأعلى",
} as const

export type ShopFilters = {
  q: string
  category: number | null // code
  offers: boolean
  ready: boolean
  bundles: boolean
  max: number | null
  sort: keyof typeof SORTS | null // null: the owner's order
}

export const NO_FILTERS: ShopFilters = {
  q: "",
  category: null,
  offers: false,
  ready: false,
  bundles: false,
  max: null,
  sort: null,
}

const positive = (value: string | null) => (value && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null)

export function readFilters(params: Pick<URLSearchParams, "get">): ShopFilters {
  const sort = params.get("sort")
  return {
    q: (params.get("q") ?? "").trim().slice(0, 80),
    category: positive(params.get("category")),
    offers: params.get("offers") === "1",
    ready: params.get("ready") === "1",
    bundles: params.get("bundles") === "1",
    max: positive(params.get("max")),
    sort: sort !== null && Object.hasOwn(SORTS, sort) ? (sort as keyof typeof SORTS) : null,
  }
}

export function filterQuery(filters: ShopFilters): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value === true ? "1" : String(value))
  }
  const query = params.toString()
  return query && `?${query}`
}

export function applyFilters(
  cards: ProductCardData[],
  filters: ShopFilters,
  categoryId: string | null // of filters.category
): ProductCardData[] {
  const words = searchKey(filters.q).split(/\s+/).filter(Boolean)
  const found = cards.filter(
    (card) =>
      words.every((word) => card.search.includes(word)) &&
      (filters.category === null || card.category === categoryId) &&
      (!filters.offers || card.offer !== null) &&
      (!filters.ready || card.stock === "ready") &&
      (!filters.bundles || card.isBundle) &&
      (filters.max === null || (card.price !== null && card.price <= filters.max))
  )
  if (filters.sort === "new") return found.sort((a, b) => b.createdAt - a.createdAt)
  if (filters.sort) {
    const way = filters.sort === "low" ? 1 : -1
    // Priced on request: always last.
    return found.sort((a, b) =>
      a.price === null || b.price === null
        ? Number(a.price === null) - Number(b.price === null)
        : way * (a.price - b.price)
    )
  }
  return found
}

// Round amounts that split these products: each leaves some in and some out.
export function priceSteps(cards: ProductCardData[]): number[] {
  const prices = cards.flatMap((card) => card.price ?? [])
  return [1000, 2000, 3000, 5000, 10000, 20000]
    .filter((step) => prices.some((p) => p <= step) && prices.some((p) => p > step))
    .slice(0, 4)
}
