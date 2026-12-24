// Turns order_events rows (written by database triggers) into sentences the owner can read.
import type { Tables } from "@/lib/database.types"
import { formatDZD, formatNumber } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { countPieces } from "@/lib/order/text"
import {
  DELIVERY_TYPES,
  isOrderStatus,
  ORDER_STATUS,
  PAYMENT_KINDS,
  PAYMENT_METHODS,
} from "@/lib/orders/status"
import { ltr } from "@/lib/orders/text"
import type { HistoryEntry } from "@/lib/orders/types"

export type HistoryNames = {
  admins: Map<string, string>
  wilayas: Map<number, string>
  communes: Map<number, string>
  companies: Map<string, string>
}

type Data = Record<string, unknown>

const asData = (value: unknown): Data =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Data) : {}

const MONEY_LABELS: Record<string, string> = {
  subtotal: "مجموع المنتجات",
  delivery_fee: "رسوم التوصيل",
  discount: "الخصم",
  total: "المجموع",
  deposit_required: "العربون المطلوب",
}

const FIELD_LABELS: Record<string, string> = {
  customer_name: "اسم الزبونة",
  customer_phone: "الهاتف",
  customer_instagram: "إنستغرام",
  wilaya_code: "الولاية",
  commune_id: "البلدية",
  address: "العنوان",
  delivery_type: "طريقة التوصيل",
  delivery_company_id: "شركة التوصيل",
  tracking_number: "رقم التتبع",
  coupon_code: "كود التخفيض",
  due_date: "موعد الجاهزية",
  event_date: "تاريخ المناسبة",
  guest_count: "عدد المدعوين",
  theme_notes: "تفاصيل المناسبة",
  notes: "ملاحظة الزبونة",
  internal_notes: "ملاحظاتكِ",
  is_wedding: "توزيعات العروس",
  is_quote: "طلب تسعيرة",
}

// Long free text is not repeated in full in the history.
const LONG_FIELDS = new Set(["theme_notes", "notes", "internal_notes"])

const amount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) ? formatDZD(value) : "—"

const lookup = <T>(map: Map<T, string>, key: unknown) => map.get(key as T) ?? "غير معروفة"

function fieldValue(field: string, value: unknown, names: HistoryNames): string {
  if (value === null || value === undefined || value === "") return "فارغ"
  switch (field) {
    case "wilaya_code":
      return lookup(names.wilayas, value)
    case "commune_id":
      return lookup(names.communes, value)
    case "delivery_company_id":
      return lookup(names.companies, value)
    case "delivery_type":
      return value === "home" || value === "office" ? DELIVERY_TYPES[value] : String(value)
    case "due_date":
    case "event_date":
      return formatDate(String(value))
    case "is_wedding":
    case "is_quote":
      return value ? "نعم" : "لا"
    case "customer_phone":
    case "tracking_number":
    case "coupon_code":
      return ltr(String(value))
    case "customer_instagram":
      return ltr(`@${String(value)}`)
    default:
      return String(value)
  }
}

const status = (value: unknown) =>
  isOrderStatus(value) ? ORDER_STATUS[value].label : String(value ?? "")

const quantity = (value: unknown) =>
  typeof value === "number" ? formatNumber(value) : String(value ?? "")

function optionNames(value: unknown): string {
  if (!Array.isArray(value)) return ""
  return value.map((option) => String(asData(option).name ?? "")).filter(Boolean).join("، ")
}

function itemLabel(item: Data): string {
  const options = optionNames(item.options)
  return options ? `${String(item.name)} (${options})` : String(item.name)
}

// Ready pieces a line took or gave back. Older events carry no stock_taken.
function stockLines(before: unknown, item: Data): string[] {
  const moved = Number(item.stock_taken ?? 0) - Number(before ?? 0)
  if (moved === 0) return []
  const pieces = countPieces(Math.abs(moved))
  return [
    moved > 0
      ? `حُجزت من القطع الجاهزة: ${itemLabel(item)}، ${pieces}`
      : `أُعيدت إلى القطع الجاهزة: ${itemLabel(item)}، ${pieces}`,
  ]
}

function paymentLabel(payment: Data): string {
  const kind = PAYMENT_KINDS[payment.kind as keyof typeof PAYMENT_KINDS] ?? "دفعة"
  const method = PAYMENT_METHODS[payment.method as keyof typeof PAYMENT_METHODS] ?? ""
  return `${kind}: ${amount(payment.amount)}${method ? `، ${method}` : ""}`
}

export function describeEvent(event: Tables<"order_events">, names: HistoryNames): string[] {
  const before = asData(event.old)
  const after = asData(event.new)

  switch (event.type) {
    case "created":
      return [
        after.source === "form" ? "وصلت الطلبية من نموذج الطلب" : "أُضيفت الطلبية يدوياً",
        `الحالة: ${status(after.status)}، المجموع: ${amount(after.total)}`,
        ...(typeof after.coupon_code === "string"
          ? [`كود التخفيض ${ltr(after.coupon_code)}: خصم ${amount(after.discount)}`]
          : []),
        ...(Array.isArray(after.items) ? after.items : [])
          .map(asData)
          .filter((item) => Number(item.stock_taken) > 0)
          .map((item) => `من القطع الجاهزة: ${itemLabel(item)}، ${countPieces(Number(item.stock_taken))}`),
        ...(typeof after.photo_request === "string" ? ["مع طلب بالصورة"] : []),
      ]
    case "status_changed":
      return [`الحالة: من «${status(before.status)}» إلى «${status(after.status)}»`]
    case "money_changed":
      return Object.keys(MONEY_LABELS)
        .filter((key) => key in after)
        .map((key) => `${MONEY_LABELS[key]}: من ${amount(before[key])} إلى ${amount(after[key])}`)
    case "updated":
      return Object.keys(FIELD_LABELS)
        .filter((key) => key in after)
        .map((key) =>
          LONG_FIELDS.has(key)
            ? `${FIELD_LABELS[key]}: ${after[key] ? "تعديل النص" : "حذف النص"}`
            : `${FIELD_LABELS[key]}: من «${fieldValue(key, before[key], names)}» إلى «${fieldValue(key, after[key], names)}»`
        )
    case "item_added":
      return [
        `إضافة منتج: ${itemLabel(after)}، الكمية ${quantity(after.qty)}، سعر القطعة ${amount(after.unit_price)}${
          after.promotion_name ? ` ضمن «${String(after.promotion_name)}»` : ""
        }`,
        ...stockLines(0, after),
      ]
    case "item_removed":
      return [
        `حذف منتج: ${itemLabel(before)}، الكمية ${quantity(before.qty)}`,
        ...stockLines(before.stock_taken, { ...before, stock_taken: 0 }),
      ]
    case "item_updated": {
      const changes: string[] = []
      if (before.qty !== after.qty) {
        changes.push(`الكمية من ${quantity(before.qty)} إلى ${quantity(after.qty)}`)
      }
      if (before.unit_price !== after.unit_price) {
        changes.push(`سعر القطعة من ${amount(before.unit_price)} إلى ${amount(after.unit_price)}`)
      }
      if (before.name !== after.name) changes.push(`الاسم من «${String(before.name)}»`)
      if (optionNames(before.options) !== optionNames(after.options)) {
        changes.push("تغيير الخيارات")
      }
      if (before.promotion_name && !after.promotion_name) {
        changes.push(`لم يعد ضمن تخفيض «${String(before.promotion_name)}»`)
      }
      return [
        ...(changes.length ? [`تعديل ${itemLabel(after)}: ${changes.join("، ")}`] : []),
        ...stockLines(before.stock_taken, after),
      ]
    }
    case "payment_added":
      return [`تسجيل ${paymentLabel(after)}`]
    case "payment_removed":
      return [`حذف دفعة مسجّلة (${paymentLabel(before)})`]
    case "payment_updated":
      return [`تعديل دفعة: من (${paymentLabel(before)}) إلى (${paymentLabel(after)})`]
    case "deposit_decision": {
      const refunded = Number(after.refunded ?? 0)
      const kept = Number(after.kept ?? 0)
      if (refunded === 0) return [`الاحتفاظ بالمبلغ المدفوع: ${amount(kept)}`]
      if (kept === 0) return [`استرجاع المبلغ المدفوع كاملاً: ${amount(refunded)}`]
      return [`استرجاع ${amount(refunded)} والاحتفاظ بـ ${amount(kept)}`]
    }
    default:
      return ["تعديل على الطلبية"]
  }
}

// Newest first. Events written by one action share their instant, so they read as one entry.
export function buildHistory(
  events: Tables<"order_events">[],
  names: HistoryNames
): HistoryEntry[] {
  const entries = new Map<string, HistoryEntry>()
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    const lines = describeEvent(event, names)
    if (lines.length === 0) continue
    const key = `${event.created_at}|${event.actor ?? ""}`
    const entry = entries.get(key)
    if (entry) {
      entry.lines.push(...lines)
      continue
    }
    const created = event.type === "created" && asData(event.new).source === "form"
    entries.set(key, {
      key,
      at: event.created_at,
      actor: event.actor
        ? (names.admins.get(event.actor) ?? "الإدارة")
        : created
          ? "الزبونة"
          : "النظام",
      lines,
    })
  }
  return [...entries.values()].reverse()
}
