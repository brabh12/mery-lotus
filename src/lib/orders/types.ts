import type { Tables } from "@/lib/database.types"
import type { DeliveryType, OrderStatus } from "@/lib/rpc-types"

// admin_list_orders()
export type OrderRow = {
  id: string
  ref: string
  customer_name: string
  customer_phone: string
  status: OrderStatus
  source: "form" | "admin"
  is_quote: boolean
  is_wedding: boolean
  due_date: string | null
  created_at: string
  total: number
  balance: number
  overpaid: number
  wilaya_name: string | null
  is_blacklisted: boolean
  items: { name: string; qty: number }[]
}

export type OrderList = {
  today: string
  total: number // orders matching the filters and the selected status
  counts: Partial<Record<OrderStatus, number>>
  rows: OrderRow[]
}

// Choices offered by the item, delivery and new-order forms.
export type ProductChoice = {
  id: string
  name: string
  category_id: string
  base_price: number
  is_custom_quote: boolean
  is_wedding: boolean
  is_active: boolean
  promotion: { name: string; kind: "percent" | "fixed_price"; value: number } | null // running now
  options: { id: string; group_name: string; name: string; price_delta: number; is_active: boolean }[]
}

export type CatalogChoices = {
  categories: { id: string; name: string }[]
  products: ProductChoice[]
}

export type DeliveryChoices = {
  wilayas: { code: number; name: string }[]
  companies: { id: string; name: string; is_default: boolean; is_active: boolean }[]
}

export type OptionSnapshot = { id: string; group: string; name: string; price_delta: number }

export type OrderItem = Omit<Tables<"order_items">, "options_snapshot" | "line_total"> & {
  options_snapshot: OptionSnapshot[]
  line_total: number
}

export type OrderAttachment = {
  id: string
  kind: string
  path: string
  url: string | null // signed, one hour
  created_at: string
}

export type HistoryEntry = {
  key: string
  at: string
  actor: string
  lines: string[]
}

export type OrderDetail = {
  today: string
  order: Tables<"orders">
  items: OrderItem[]
  payments: Tables<"payments">[]
  attachments: OrderAttachment[]
  history: HistoryEntry[]
  paid: number // payments minus refunds
  balance: number // never negative
  overpaid: number
  reviewCount: number // reviews this order already received
  isBlacklisted: boolean
  wilayaName: string | null
  communeName: string | null
  companyName: string | null
}

export type MessageTemplate = { id: string; name: string; body: string }

export type DeliveryFee =
  | { available: true; fee: number; company_id: string; company_name: string; type: DeliveryType }
  | { available: false }
