// The unfinished order, kept in localStorage so closing Instagram loses nothing. It is also the
// cart: the store pages add lines to it through lib/cart/store.ts while /order may be open in
// another tab. Files cannot be stored and are picked again.
//
// The saved copy owns the lines. They change only through updateDraftLines, which starts from the
// saved lines; saveDraft (the other fields) never writes its own idea of them.
import * as z from "zod/mini"

import { lineKey } from "@/lib/order/pricing"
import type { PublicCatalog } from "@/lib/rpc-types"
import { orderLineSchema, type OrderLineValues, type OrderValues } from "@/lib/schemas/order"
import type { Step } from "@/components/order/step-progress"

const KEY = "ml.order-draft.v1"
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

export type Draft = { values: OrderValues; step: Step }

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
    // Optional: drafts saved before coupons existed have none.
    coupon_code: z.optional(z.string()),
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
    coupon_code: "",
  }
}

export const freshOrder = () => blankOrder(newKey())

// Private mode or full storage: the cart then lives as long as the page does.
let blocked = false
let memory: string | null = null

function readRaw(): string | null {
  if (!blocked) {
    try {
      return localStorage.getItem(KEY)
    } catch {
      blocked = true
    }
  }
  return memory
}

const listeners = new Set<() => void>()

function writeRaw(raw: string | null): void {
  memory = raw
  if (!blocked) {
    try {
      if (raw === null) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, raw)
    } catch {
      blocked = true
    }
  }
  for (const listener of listeners) listener()
}

// Changes made by another tab.
export function onOtherTab(listener: () => void): () => void {
  function onStorage(event: StorageEvent) {
    if (event.key === KEY || event.key === null) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => window.removeEventListener("storage", onStorage)
}

// Every change, from this tab or another.
export function subscribeDraft(listener: () => void): () => void {
  listeners.add(listener)
  const stop = onOtherTab(listener)
  return () => {
    listeners.delete(listener)
    stop()
  }
}

let parsedRaw: string | null = null
let parsed: (Draft & { savedAt: number }) | null = null

function parse(raw: string): typeof parsed {
  try {
    const result = storedSchema.safeParse(JSON.parse(raw))
    if (!result.success) return null
    const { values, step, savedAt } = result.data
    return {
      savedAt,
      step,
      values: {
        ...values,
        photo_request: values.photo_request ?? null,
        coupon_code: values.coupon_code ?? "",
      },
    }
  } catch {
    return null
  }
}

// null: nothing saved, too old, or unreadable.
export function readDraft(): Draft | null {
  const raw = readRaw()
  if (raw !== parsedRaw) {
    parsedRaw = raw
    parsed = raw === null ? null : parse(raw)
  }
  return parsed && Date.now() - parsed.savedAt <= MAX_AGE_MS ? parsed : null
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

export function writeDraft(values: OrderValues, step: Step): void {
  const nothing = !values.idempotency_key || isEmpty(values)
  writeRaw(nothing ? null : JSON.stringify({ savedAt: Date.now(), step, values }))
}

export const clearDraft = () => writeRaw(null)

// Saves the form's fields around the saved lines. A draft with another key was started by another
// tab after this order ended: the form is about to load it, so it is left alone.
export function saveDraft(values: OrderValues, step: Step): void {
  const saved = readDraft()
  if (saved && saved.values.idempotency_key !== values.idempotency_key) return
  writeDraft(saved ? { ...values, items: saved.values.items } : values, step)
}

// The one way the form changes lines. Returns the new lines, for the form to show.
export function updateDraftLines(
  values: OrderValues,
  step: Step,
  update: (lines: OrderLineValues[]) => OrderLineValues[]
): OrderLineValues[] {
  const saved = readDraft()?.values
  const items = update(saved?.items ?? values.items)
  // Another key: a cart started since (an "undo" pressed on a store page). It keeps its details.
  const other = saved && saved.idempotency_key !== values.idempotency_key
  writeDraft({ ...(other ? saved : values), items }, other ? 1 : step)
  return items
}

// The lines of a send that got no answer: that order may exist already. Kept apart from the draft
// and across visits, because a later send with the same key returns that order as it was.
const SENT_KEY = "ml.order-sent.v1"
const sentSchema = z.object({ key: z.string(), items: z.array(orderLineSchema) })
let sentMemory: string | null = null

export function readSent(idempotencyKey: string): OrderLineValues[] | null {
  let raw = sentMemory
  try {
    raw = localStorage.getItem(SENT_KEY) ?? raw
  } catch {}
  if (raw === null) return null
  try {
    const result = sentSchema.safeParse(JSON.parse(raw))
    return result.success && result.data.key === idempotencyKey ? result.data.items : null
  } catch {
    return null
  }
}

// null: that send was refused, or its answer came.
export function writeSent(idempotencyKey: string, items: OrderLineValues[] | null): void {
  sentMemory = items && JSON.stringify({ key: idempotencyKey, items })
  try {
    if (sentMemory === null) localStorage.removeItem(SENT_KEY)
    else localStorage.setItem(SENT_KEY, sentMemory)
  } catch {}
}

// The order with this key was sent. Whatever was added since starts a new cart. Returns whether
// something was.
export function finishDraft(idempotencyKey: string, sent: OrderLineValues[]): boolean {
  const saved = readDraft()
  if (!saved) {
    clearDraft()
    return false
  }
  if (saved.values.idempotency_key !== idempotencyKey) return false
  const left = saved.values.items.flatMap((line) => {
    const twin = sent.find((other) => lineKey(other) === lineKey(line))
    const qty = line.qty - (twin?.qty ?? 0)
    return qty > 0 ? [{ ...line, qty }] : []
  })
  if (left.length > 0) writeDraft({ ...freshOrder(), items: left }, 1)
  else clearDraft()
  return left.length > 0
}

// The saved order as this catalog allows it. Lines are left as they are: the page may hold an
// older catalog than the store page that added them (the wizard refreshes, then prunes).
export function loadDraft(catalog: PublicCatalog): Draft | null {
  const draft = readDraft()
  if (!draft) {
    if (readRaw() !== null) clearDraft() // too old or unreadable
    return null
  }
  const values: OrderValues = { ...draft.values }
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
    values.wedding = { ...values.wedding, event_date: "" }
  }
  return { values, step: values.items.length && !values.photo_request ? draft.step : 1 }
}
