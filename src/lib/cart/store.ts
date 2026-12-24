// The cart as the store pages see it. The cart IS the saved draft of /order
// (components/order/draft.ts): these two read and change it from anywhere on the site.
import { useSyncExternalStore } from "react"

import { freshOrder, readDraft, subscribeDraft, writeDraft } from "@/components/order/draft"
import { lineKey } from "@/lib/order/pricing"
import { MAX_LINES, MAX_QTY, type OrderLineValues } from "@/lib/schemas/order"

// Lines with this one added: same product and options share a line. null: no room left.
// `maxLines` is one less while a photo request takes a line.
export function mergeLine(
  lines: OrderLineValues[],
  line: OrderLineValues,
  maxLines = MAX_LINES
): OrderLineValues[] | null {
  const twin = lines.findIndex((other) => lineKey(other) === lineKey(line))
  if (twin < 0) return lines.length >= maxLines ? null : [...lines, line]
  if (lines[twin].qty >= MAX_QTY) return null
  return lines.map((other, i) =>
    i === twin ? { ...other, qty: Math.min(MAX_QTY, other.qty + line.qty) } : other
  )
}

function pieces(): number {
  const values = readDraft()?.values
  if (!values) return 0
  // A photo request counts as one piece, as in the cart itself.
  const request = values.photo_request?.description.trim() ? 1 : 0
  return values.items.reduce((sum, line) => sum + line.qty, request)
}

// Pieces in the cart. 0 on the server and before hydration.
export function useCartCount(): number {
  return useSyncExternalStore(subscribeDraft, pieces, () => 0)
}

export function piecesInCart(productId: string): number {
  const items = readDraft()?.values.items ?? []
  return items.reduce((sum, line) => sum + (line.product_id === productId ? line.qty : 0), 0)
}

// Adds a line and makes /order open on the cart. A wedding product needs no date here: the cart
// asks for it before the next step.
export function addToCart(line: OrderLineValues): "added" | "full" {
  const values = readDraft()?.values ?? freshOrder()
  const items = mergeLine(values.items, line, MAX_LINES - (values.photo_request ? 1 : 0))
  if (!items) return "full"
  writeDraft({ ...values, items }, 1)
  return "added"
}
