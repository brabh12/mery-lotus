// One order line while it is being edited. The prices here are previews and the admin's typed
// values; the database builds the stored line (admin_create_order, admin_save_order_item).
import type { ItemInput } from "@/lib/orders/schemas"
import type { OrderItem, ProductChoice } from "@/lib/orders/types"

export type DraftLine = ItemInput & {
  options_text: string
  saved_option_ids: string[] // options of the stored snapshot
  display_price: number // typed price, or the catalog price shown before saving
  unpriced: boolean // a custom-quote product still waiting for its price
  is_wedding: boolean
}

export function catalogPrice(product: ProductChoice, optionIds: string[]): number {
  if (product.is_custom_quote) return 0
  return product.options
    .filter((option) => optionIds.includes(option.id))
    .reduce((sum, option) => sum + option.price_delta, product.base_price)
}

export function lineFromItem(item: OrderItem): DraftLine {
  return {
    id: item.id,
    product_id: item.product_id,
    name: item.name_snapshot,
    category_id: item.category_id,
    option_ids: null, // keep what is stored until the options are changed
    qty: item.qty,
    unit_price: item.unit_price_snapshot,
    options_text: item.options_snapshot.map((option) => option.name).join("، "),
    saved_option_ids: item.options_snapshot.map((option) => option.id),
    display_price: item.unit_price_snapshot,
    unpriced: item.is_custom_quote && item.unit_price_snapshot === 0,
    is_wedding: false,
  }
}

export function toItemInput(line: DraftLine): ItemInput {
  const { id, product_id, name, category_id, option_ids, qty, unit_price } = line
  return { id, product_id, name, category_id, option_ids, qty, unit_price }
}
