// Order statuses, flags and payment labels for the admin (docs/DESIGN.md, "Order status").
// Safe to import from server and client files.
import {
  BadgeCheck,
  CircleCheckBig,
  CircleX,
  Flame,
  Hourglass,
  Inbox,
  PackageCheck,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react"

import type { DeliveryType, OrderStatus, PaymentKind, PaymentMethod } from "@/lib/rpc-types"

type StatusMeta = {
  label: string
  icon: LucideIcon
  className: string
  mirror?: boolean // directional icon, flipped in RTL
}

// Full class strings so Tailwind can detect them.
export const ORDER_STATUS: Record<OrderStatus, StatusMeta> = {
  new: {
    label: "جديدة",
    icon: Inbox,
    className: "bg-status-new text-status-new-foreground border-status-new-border",
  },
  awaiting_deposit: {
    label: "بانتظار العربون",
    icon: Hourglass,
    className: "bg-status-awaiting text-status-awaiting-foreground border-status-awaiting-border",
  },
  confirmed: {
    label: "مؤكدة",
    icon: BadgeCheck,
    className: "bg-status-confirmed text-status-confirmed-foreground border-status-confirmed-border",
  },
  in_production: {
    label: "قيد التحضير",
    icon: Flame,
    className:
      "bg-status-production text-status-production-foreground border-status-production-border",
  },
  ready: {
    label: "جاهزة",
    icon: PackageCheck,
    className: "bg-status-ready text-status-ready-foreground border-status-ready-border",
  },
  shipped: {
    label: "عند شركة التوصيل",
    icon: Truck,
    mirror: true,
    className: "bg-status-shipped text-status-shipped-foreground border-status-shipped-border",
  },
  delivered: {
    label: "مُسلّمة",
    icon: CircleCheckBig,
    className: "bg-status-delivered text-status-delivered-foreground border-status-delivered-border",
  },
  cancelled: {
    label: "ملغاة",
    icon: CircleX,
    className: "bg-status-cancelled text-status-cancelled-foreground border-status-cancelled-border",
  },
  returned: {
    label: "مرتجعة",
    icon: Undo2,
    mirror: true,
    className: "bg-status-returned text-status-returned-foreground border-status-returned-border",
  },
}

// The normal path of an order, in order.
export const STATUS_FLOW = [
  "new",
  "awaiting_deposit",
  "confirmed",
  "in_production",
  "ready",
  "shipped",
  "delivered",
] as const satisfies readonly OrderStatus[]

// Side exits: they ask what happened to the money first.
export const CLOSING_STATUSES = ["cancelled", "returned"] as const
export type ClosingStatus = (typeof CLOSING_STATUSES)[number]

export const ALL_STATUSES: readonly OrderStatus[] = [...STATUS_FLOW, ...CLOSING_STATUSES]

export function isClosingStatus(status: OrderStatus): status is ClosingStatus {
  return (CLOSING_STATUSES as readonly OrderStatus[]).includes(status)
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ALL_STATUSES as readonly string[]).includes(value)
}

// The one-tap action offered on the order page.
export function nextStep(order: {
  status: OrderStatus
  depositDue: boolean // a deposit is required and not yet covered
  handDelivery: boolean // no wilaya: handed over in person
}): { to: OrderStatus; label: string } | null {
  switch (order.status) {
    case "new":
      return order.depositDue
        ? { to: "awaiting_deposit", label: "نقلها إلى انتظار العربون" }
        : { to: "confirmed", label: "تأكيد الطلبية" }
    case "awaiting_deposit":
      return { to: "confirmed", label: "تأكيد الطلبية" }
    case "confirmed":
      return { to: "in_production", label: "بدء التحضير" }
    case "in_production":
      return { to: "ready", label: "إنهاء التحضير" }
    case "ready":
      return order.handDelivery
        ? { to: "delivered", label: "تأكيد التسليم" }
        : { to: "shipped", label: "إرسالها مع شركة التوصيل" }
    case "shipped":
      return { to: "delivered", label: "تأكيد التسليم" }
    default:
      return null
  }
}

// The due date is the day the order must be ready, so only unfinished orders can be late.
// Same list as the overdue filter in admin_list_orders.
export const UNFINISHED: readonly OrderStatus[] = [
  "new",
  "awaiting_deposit",
  "confirmed",
  "in_production",
]
export const DUE_SOON_DAYS = 3

export type DueState = {
  days: number // from today to the due date; negative when passed
  overdue: boolean
  soon: boolean
}

// Both dates are "YYYY-MM-DD" in the shop zone.
export function dueState(status: OrderStatus, dueDate: string, today: string): DueState {
  const days = Math.round((Date.parse(dueDate) - Date.parse(today)) / 86_400_000)
  const open = UNFINISHED.includes(status)
  return { days, overdue: open && days < 0, soon: open && days >= 0 && days <= DUE_SOON_DAYS }
}

export const PAYMENT_KINDS: Record<PaymentKind, string> = {
  deposit: "عربون",
  balance: "باقي المبلغ",
  full: "دفع كامل",
  refund: "استرجاع",
}

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: "نقداً",
  ccp: "CCP",
  baridimob: "BaridiMob",
  other: "أخرى",
}

export const DELIVERY_TYPES: Record<DeliveryType, string> = {
  office: "إلى مكتب التوصيل",
  home: "إلى المنزل",
}

export const ATTACHMENT_KINDS = {
  photo: "صورة",
  deposit_receipt: "وصل دفع",
  reference: "صورة مرجعية",
} as const
export type AttachmentKind = keyof typeof ATTACHMENT_KINDS

// Labels of every stored kind. request_photo comes only from the public form (photo request),
// so it is not one of the kinds the admin picks when adding a file.
export const ATTACHMENT_LABELS: Record<AttachmentKind | "request_photo", string> = {
  ...ATTACHMENT_KINDS,
  request_photo: "صورة طلب الزبونة",
}
