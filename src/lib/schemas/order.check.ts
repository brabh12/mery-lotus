// Self-check of the order schemas for photo requests. Not part of the app. Run with:
//   npx esbuild src/lib/schemas/order.check.ts --bundle --platform=node --log-level=warning | node
import assert from "node:assert/strict"

import {
  isCouponCode,
  MESSAGES,
  normalizeCoupon,
  orderSchema,
  submitOrderSchema,
  toCreateOrderPayload,
  type SubmitOrderInput,
} from "@/lib/schemas/order"

const base: SubmitOrderInput = {
  idempotency_key: "check-key-0001",
  items: [],
  photo_request: null,
  customer: { name: "ليلى", phone: "0551112233", instagram: "" },
  delivery: {
    wilaya_code: 16,
    commune_id: 1,
    commune_name: "بلدية",
    commune_required: true,
    type: "office",
    address: "",
  },
  wedding: { event_date: "", guest_count: "", theme_notes: "" },
  notes: "",
  coupon_code: "",
  honeypot: "",
  expected_total: null,
  uploads: [],
}

const item = { product_id: "e0000000-0000-4000-8000-0000000001a1", qty: 1, option_ids: [] }
const photo = { kind: "request_photo" as const, type: "image/jpeg", size: 1000 }
const receipt = { kind: "deposit_receipt" as const, type: "application/pdf", size: 1000 }
const reference = { kind: "reference" as const, type: "image/png", size: 1000 }

function ok(input: SubmitOrderInput, label: string) {
  const result = submitOrderSchema.safeParse(input)
  assert.equal(result.success, true, `${label}: ${JSON.stringify(result.error?.issues)}`)
}
function fails(input: SubmitOrderInput, label: string) {
  assert.equal(submitOrderSchema.safeParse(input).success, false, label)
}

// Something to order
fails(base, "no item and no photo request")
const empty = orderSchema.safeParse(base)
assert.equal(empty.success, false)
assert.equal(empty.error?.issues[0]?.message, MESSAGES.itemsOrPhoto, "empty order message")
assert.deepEqual(empty.error?.issues[0]?.path, ["items"], "empty order error sits on items")
ok({ ...base, items: [item] }, "catalog item only")
ok({ ...base, photo_request: { description: "مثل الصورة" }, uploads: [photo] }, "photo request only")
ok(
  { ...base, items: [item], photo_request: { description: "مثل الصورة" }, uploads: [photo] },
  "mixed order"
)

// Description
const withPhoto = (description: string) => ({ ...base, photo_request: { description }, uploads: [photo] })
fails(withPhoto("   "), "blank description")
fails(withPhoto("اب"), "2-character description")
ok(withPhoto("  ابت  "), "3 characters after trimming")
ok(withPhoto("ب".repeat(500)), "500 characters")
fails(withPhoto("ب".repeat(501)), "501 characters")
// Characters, not UTF-16 units, as the database's char_length counts them.
fails(withPhoto("🌸🌸"), "2 emoji are 2 characters")
ok(withPhoto("🌸🌸🌸"), "3 emoji are 3 characters")
ok(withPhoto("🌸".repeat(500)), "500 emoji are 500 characters")

// Photos travel with the request, within their quota
fails({ ...base, photo_request: { description: "مثل الصورة" } }, "photo request without photos")
fails({ ...base, items: [item], uploads: [photo] }, "photos without a photo request")
ok({ ...withPhoto("مثل الصورة"), uploads: [photo, photo, photo] }, "3 photos")
fails({ ...withPhoto("مثل الصورة"), uploads: [photo, photo, photo, photo] }, "4 photos")
ok(
  { ...withPhoto("مثل الصورة"), uploads: [photo, photo, photo, receipt, reference] },
  "3 photos + receipt + reference"
)
fails({ ...base, items: [item], uploads: [receipt, receipt] }, "2 receipts")

// The photo request takes one of the 30 lines.
ok({ ...withPhoto("مثل الصورة"), items: Array(29).fill(item) }, "29 items + photo request")
fails({ ...withPhoto("مثل الصورة"), items: Array(30).fill(item) }, "30 items + photo request")
ok({ ...base, items: Array(30).fill(item) }, "30 items without photo request")

// Payload sent to create_order
const parsed = submitOrderSchema.parse({ ...withPhoto("  مثل الصورة  ") })
const payload = toCreateOrderPayload(parsed)
assert.deepEqual(payload.items, [], "photo-only payload has no items")
assert.deepEqual(payload.photo_request, { description: "مثل الصورة" }, "description is trimmed")
assert.equal(
  toCreateOrderPayload(submitOrderSchema.parse({ ...base, items: [item] })).photo_request,
  null,
  "no photo request is sent as null"
)

// Coupon and the total she saw
assert.equal(normalizeCoupon(" eid ٢٠-26\u200f "), "EID2026", "typed codes are normalised")
assert.equal(isCouponCode("AB"), false, "2 characters")
fails({ ...base, items: [item], coupon_code: "eid" }, "a code is sent in capitals")
fails({ ...base, items: [item], expected_total: 10.5 }, "a total is a whole number")
const priced = toCreateOrderPayload(
  submitOrderSchema.parse({ ...base, items: [item], coupon_code: "EID2026", expected_total: 1500 })
)
assert.equal(priced.coupon_code, "EID2026")
assert.equal(priced.expected_total, 1500)
assert.equal(payload.coupon_code, null, "no coupon is sent as null")

console.log("order schema checks passed")
