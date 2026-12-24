// Self-check of the price preview and of the saved cart. Not part of the app. Run with:
//   npx esbuild src/lib/order/pricing.check.ts --bundle --platform=node --log-level=warning | node
import assert from "node:assert/strict"

import {
  blankOrder,
  finishDraft,
  freshOrder,
  readDraft,
  saveDraft,
  updateDraftLines,
} from "@/components/order/draft"
import { addToCart } from "@/lib/cart/store"
import {
  availability,
  buildCart,
  estimateDeposit,
  isPromotionRunning,
  productPrice,
  withPhotoRequest,
} from "@/lib/order/pricing"
import type { CatalogProduct, CatalogPromotion, PublicCatalog } from "@/lib/rpc-types"
import type { OrderValues } from "@/lib/schemas/order"

const NOW = Date.parse("2027-01-07T12:00:00Z")
const id = (n: number) => `e0000000-0000-4000-8000-00000000000${n}`
const product = (n: number, over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: id(n),
  code: n,
  category_id: id(9),
  created_at: "2026-12-01T00:00:00Z",
  name: `منتج ${n}`,
  description: null,
  base_price: 1000,
  prep_days: 10,
  is_custom_quote: false,
  is_wedding: false,
  options: [{ id: id(8), group_name: "الحجم", name: "كبير", price_delta: 255 }],
  images: [],
  promotion: null,
  stock_qty: null,
  backorder: true,
  is_bundle: false,
  bundle_items: [],
  bundle_value: null,
  rating: null,
  ...over,
})
const promotion = (over: Partial<CatalogPromotion> = {}): CatalogPromotion => ({
  name: "عرض",
  kind: "percent",
  value: 15,
  ends_at: null,
  ...over,
})
const line = (n: number, qty = 1, option_ids: string[] = []) => ({ product_id: id(n), qty, option_ids })

// Promotions
const percent = product(1, { promotion: promotion() })
assert.deepEqual(productPrice(product(1), [id(8)], NOW), { price: 1255, listPrice: 1255 })
// 1255 * 15 / 100 = 188.25 -> 188 off
assert.deepEqual(productPrice(percent, [id(8)], NOW), { price: 1067, listPrice: 1255 }, "integer division")
const fixed = product(1, { promotion: promotion({ kind: "fixed_price", value: 800 }) })
assert.deepEqual(productPrice(fixed, [id(8)], NOW), { price: 1055, listPrice: 1255 }, "options are added")
const above = product(1, { promotion: promotion({ kind: "fixed_price", value: 1500 }) })
assert.deepEqual(productPrice(above, [], NOW), { price: 1000, listPrice: 1000 }, "never above list")
const ended = promotion({ ends_at: "2027-01-07T12:00:00Z" })
assert.equal(isPromotionRunning(ended, NOW), false, "the end is excluded")
assert.equal(isPromotionRunning(ended, NOW - 1), true)
assert.equal(isPromotionRunning(ended, 0), true, "0: before hydration")
assert.equal(productPrice(product(1, { promotion: ended }), [], NOW)?.price, 1000)
assert.equal(productPrice(product(1, { is_custom_quote: true, base_price: null }), [], NOW), null)

// Stock
assert.equal(availability(product(1)), "made")
assert.equal(availability(product(1, { stock_qty: 2 }), 2), "ready")
assert.equal(availability(product(1, { stock_qty: 2 }), 3), "backorder")
assert.equal(availability(product(1, { stock_qty: 0, backorder: false })), "sold_out")

// Two lines of one product share its pieces; ready lines need no preparation.
const three = product(2, { stock_qty: 3 })
let cart = buildCart([line(2, 2), line(2, 2, [id(8)])], [three], NOW)
assert.deepEqual(cart.lines.map((l) => [l.stock, l.left]), [["ready", 3], ["backorder", 1]])
assert.equal(cart.maxPrepDays, 10)
assert.equal(cart.hasReady && cart.hasMade, true)
cart = buildCart([line(2, 1), line(2, 2, [id(8)])], [three], NOW)
assert.deepEqual([cart.maxPrepDays, cart.hasMade], [0, false], "all ready")
cart = buildCart([line(2, 4), line(2, 3, [id(8)])], [three], NOW)
assert.deepEqual(cart.lines.map((l) => l.stock), ["backorder", "ready"], "a line takes all or none")

// Deposit: on the products after the coupon, rounded up.
const settings = {
  deposit_percent: 30,
  deposit_min_subtotal: 1000,
  deposit_always_wedding: true,
  default_prep_days: 12,
} as NonNullable<PublicCatalog["settings"]>
cart = buildCart([line(1)], [percent], NOW)
assert.deepEqual([cart.subtotal, cart.lines[0].listPrice, cart.lines[0].promotionName], [850, 1000, "عرض"])
cart = buildCart([line(1, 2)], [percent], NOW)
assert.equal(estimateDeposit(settings, cart, 101), 480, "1599 * 30% = 479.7")
assert.equal(estimateDeposit(settings, cart, 701), 0, "below the minimum after the coupon")
assert.equal(estimateDeposit(settings, withPhotoRequest(cart, true, settings)), 0, "none on a quote")

// The saved cart, with a minimal browser.
const store = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
})
assert.equal(addToCart(line(1)), "added")
assert.equal(addToCart(line(1, 2)), "added")
assert.equal(addToCart(line(1, 1, [id(8)])), "added")
assert.deepEqual(readDraft()?.values.items, [line(1, 3), line(1, 1, [id(8)])], "same choices share a line")

// A form opened before those lines were added must not erase them.
const mine = { ...readDraft()!.values, items: [], notes: "ملاحظة" }
saveDraft(mine, 2)
assert.equal(readDraft()?.values.items.length, 2, "saving the form keeps the lines")
assert.equal(readDraft()?.values.notes, "ملاحظة")
updateDraftLines(mine, 2, (lines) => lines.filter((l) => l.option_ids.length === 0))
assert.deepEqual(readDraft()?.values.items, [line(1, 3)], "a change starts from the saved lines")
updateDraftLines(freshOrder(), 1, (lines) => [...lines, line(4)])
assert.deepEqual(readDraft()?.values.items, [line(1, 3), line(4)], "an undo joins the current cart")
assert.equal(readDraft()?.values.idempotency_key, mine.idempotency_key)
updateDraftLines(mine, 2, (lines) => lines.slice(0, 1))
saveDraft({ ...freshOrder(), notes: "x" }, 1)
assert.equal(readDraft()?.values.notes, "ملاحظة", "another order's draft is left alone")

// Lines added elsewhere while the order was being sent start a new cart.
addToCart(line(3))
finishDraft(mine.idempotency_key, [line(1, 3)])
assert.deepEqual(readDraft()?.values.items, [line(3)])
assert.notEqual(readDraft()?.values.idempotency_key, mine.idempotency_key)
finishDraft(readDraft()!.values.idempotency_key, [line(3)])
assert.equal(store.size, 0, "a sent cart is cleared")

for (let i = 0; i < 30; i++) addToCart(line(1, 1, [`e0000000-0000-4000-8000-0000000001${10 + i}`]))
assert.equal(addToCart(line(2)), "full", "30 lines at most")

// Drafts saved before coupons and photo requests existed still load.
const old: Partial<OrderValues> = { ...blankOrder("check-key-0001"), items: [line(1)] }
delete old.coupon_code
delete old.photo_request
store.set("ml.order-draft.v1", JSON.stringify({ savedAt: Date.now(), step: 2, values: old }))
assert.equal(readDraft()?.values.coupon_code, "")
assert.equal(readDraft()?.values.photo_request, null)

console.log("pricing and cart checks passed")
