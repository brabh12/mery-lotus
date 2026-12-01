// The unfinished order, kept in localStorage so closing Instagram loses nothing.
// Files cannot be stored and are picked again.
import * as z from "zod/mini"

import { pruneLines } from "@/lib/order/pricing"
import type { PublicCatalog } from "@/lib/rpc-types"
import { orderLineSchema, type OrderValues } from "@/lib/schemas/order"
import type { Step } from "@/components/order/step-progress"

const KEY = "ml.order-draft.v1"
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

// Shape only: half-typed values must survive a reload.
const storedSchema = z.object({
  savedAt: z.number(),
  step: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  values: z.object({
    idempotency_key: z.string().check(z.minLength(8), z.maxLength(100)),
    items: z.array(orderLineSchema),
    // Optional: drafts saved before photo requests existed have none.
    photo_request: z.optional(z.nullable(z.object({ description: z.string() }))),
    customer: z.object({ name: z.string(), phone: z.string(), instagram: z.string() }),
    delivery: z.object({
      wilaya_code: z.nullable(z.int()),
      commune_id: z.nullable(z.int()),
      commune_name: z.string(),
      commune_required: z.boolean(),
      type: z.nullable(z.enum(["home", "office"])),
      address: z.string(),
    }),
    wedding: z.object({ event_date: z.string(), guest_count: z.string(), theme_notes: z.string() }),
    notes: z.string(),
  }),
})

// randomUUID needs a recent browser and https; getRandomValues works everywhere.
function newKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export function blankOrder(idempotencyKey = ""): OrderValues {
  return {
    idempotency_key: idempotencyKey,
    items: [],
    photo_request: null,
    customer: { name: "", phone: "", instagram: "" },
    delivery: {
      wilaya_code: null,
      commune_id: null,
      commune_name: "",
      commune_required: true,
      type: null,
      address: "",
    },
    wedding: { event_date: "", guest_count: "", theme_notes: "" },
    notes: "",
  }
}

export const freshOrder = () => blankOrder(newKey())

export function loadDraft(catalog: PublicCatalog): { values: OrderValues; step: Step } | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = storedSchema.safeParse(JSON.parse(raw))
    if (!parsed.success || Date.now() - parsed.data.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY)
      return null
    }
    const { values: stored, step } = parsed.data
    const values: OrderValues = { ...stored, photo_request: stored.photo_request ?? null }
    values.items = pruneLines(values.items, catalog.products)
    // The photos themselves are never saved: a restored request waits for them on step 1.
    if (!catalog.settings?.photo_requests_enabled) values.photo_request = null
    // An untouched request from the photo-only form means nothing once products are shown.
    if (catalog.products.length > 0 && !values.photo_request?.description.trim()) {
      values.photo_request = null
    }
    if (!catalog.wilayas.some((w) => w.code === values.delivery.wilaya_code)) {
      values.delivery = blankOrder().delivery
    }
    if (values.wedding.event_date && values.wedding.event_date <= catalog.today) {
      values.wedding.event_date = ""
    }
    return { values, step: values.items.length && !values.photo_request ? step : 1 }
  } catch {
    return null // storage blocked or corrupt: start empty
  }
}

// An order with nothing in it is not worth restoring.
function isEmpty({ items, photo_request, customer, delivery, notes }: OrderValues): boolean {
  return (
    items.length === 0 &&
    !photo_request?.description &&
    !customer.name &&
    !customer.phone &&
    delivery.wilaya_code === null &&
    !notes
  )
}

export function saveDraft(values: OrderValues, step: Step): void {
  try {
    if (!values.idempotency_key || isEmpty(values)) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), step, values }))
  } catch {
    // Private mode or full storage: the order still works, it is just not saved.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}
