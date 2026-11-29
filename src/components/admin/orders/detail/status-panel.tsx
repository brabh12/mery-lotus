"use client"

// Top of the order page: reference, status, due date, balance, the next step and every other
// status. A status change shows at once and rolls back if the server refuses it.
import { Check, ChevronLeft, ReceiptText } from "lucide-react"
import { useLayoutEffect, useOptimistic, useState, useTransition } from "react"

import { changeStatus } from "@/app/admin/orders/actions"
import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { CloseOrderForm } from "@/components/admin/orders/detail/close-order-form"
import { useOrder } from "@/components/admin/orders/detail/order-context"
import { FlagBadges, StatusChip, type Flag } from "@/components/admin/orders/status-chip"
import { Money } from "@/components/money"
import { SheetFrame } from "@/components/order/sheet-frame"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import {
  CLOSING_STATUSES,
  dueState,
  isClosingStatus,
  nextStep,
  ORDER_STATUS,
  STATUS_FLOW,
  type ClosingStatus,
} from "@/lib/orders/status"
import { relativeDay, shortDate } from "@/lib/orders/text"
import type { OrderStatus } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

type Sheet = "statuses" | ClosingStatus | null
type OpenStatus = Exclude<OrderStatus, ClosingStatus>

export function StatusPanel({
  customerName,
  items,
  reference,
  dueDate,
  today,
  flags,
  paid,
  balance,
  overpaid,
  depositRequired,
  isQuote,
  handDelivery,
}: {
  customerName: string
  items: { id: string; name: string; qty: number }[]
  reference: string
  dueDate: string | null
  today: string
  flags: Partial<Record<Flag, boolean>>
  paid: number
  balance: number
  overpaid: number
  depositRequired: number
  isQuote: boolean
  handDelivery: boolean
}) {
  const order = useOrder()
  const [shown, setShown] = useOptimistic(order.status)
  const [pending, startTransition] = useTransition()
  const [sheet, setSheet] = useState<Sheet>(null)
  // A step that needs a second yes: confirming an order that has no price or no deposit yet.
  const [asking, setAsking] = useState<OpenStatus | null>(null)
  useLayoutEffect(
    () => () => {
      setSheet(null)
      setAsking(null)
    },
    []
  )

  const depositMissing = depositRequired > 0 && paid < depositRequired
  const waiting = shown === "new" || shown === "awaiting_deposit"
  const needsPrice = isQuote && waiting

  function choose(to: OpenStatus) {
    setSheet(null)
    const commits = waiting && to !== "new" && to !== "awaiting_deposit"
    if (commits && (isQuote || depositMissing)) setAsking(to)
    else void move(to)
  }

  function apply(from: OrderStatus, to: OpenStatus, success: string, undo?: () => void) {
    startTransition(async () => {
      setShown(to) // reverts to the server's value when the action ends
      await order.send(
        () =>
          changeStatus({
            orderId: order.orderId,
            confirmDelivered: from === "delivered",
            from,
            to,
          }),
        success,
        undo
      )
    })
  }

  async function move(to: OpenStatus) {
    if (!(await order.confirmEdit())) return
    const from = order.status
    // A cancelled or returned order that comes back is not "undone" in one tap.
    const back = isClosingStatus(from) ? null : (from as OpenStatus)
    apply(
      from,
      to,
      `الحالة الآن: ${ORDER_STATUS[to].label}`,
      back ? () => apply(to, back, "أُعيدت الحالة السابقة") : undefined
    )
  }

  const due = dueDate ? dueState(shown, dueDate, today) : null
  const step = needsPrice
    ? null
    : nextStep({ status: shown, depositDue: depositMissing, handDelivery })
  const position = (STATUS_FLOW as readonly OrderStatus[]).indexOf(shown)
  const closed = isClosingStatus(shown)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold wrap-anywhere">
          <bdi>{customerName}</bdi>
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">
            <span className="sr-only">الطلبية </span>
            <bdi dir="ltr" className="tabular-nums">
              {reference}
            </bdi>
          </p>
          <StatusChip status={shown} />
        </div>
      </div>
      <FlagBadges
        flags={{ ...flags, overdue: due?.overdue, soon: due?.soon, quote: isQuote && !closed }}
      />

      <div className="rounded-2xl border bg-card p-4">
        {/* What has to be made, without scrolling. */}
        <ul className="mb-3 flex flex-col gap-1 border-b pb-3">
          {items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-3">
              <bdi className="min-w-0 font-medium wrap-anywhere">{item.name}</bdi>
              <bdi dir="ltr" className="shrink-0 tabular-nums text-muted-foreground">
                × {formatNumber(item.qty)}
              </bdi>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-2 gap-x-4">
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">موعد الجاهزية</dt>
            <dd className={cn("text-xl font-semibold", due?.overdue && "text-destructive")}>
              {dueDate ? shortDate(dueDate, today) : "دون موعد"}
              {due && (due.overdue || due.soon) && (
                <span className="block text-sm font-medium">{relativeDay(due.days)}</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col items-end gap-1 text-end">
            <dt className="text-sm text-muted-foreground">
              {closed ? "المبلغ المحتفظ به" : overpaid > 0 ? "دفع زائد" : "المبلغ المتبقي"}
            </dt>
            <dd className="text-xl font-semibold">
              {closed ? (
                <Money amount={paid} />
              ) : overpaid > 0 ? (
                <Money amount={overpaid} className="text-warning" />
              ) : isQuote ? (
                <span className="text-base font-medium">بعد التسعير</span>
              ) : balance === 0 ? (
                <span className="text-success">مدفوعة</span>
              ) : (
                <Money amount={balance} />
              )}
            </dd>
          </div>
        </dl>

        {!closed && (
          <div className="mt-4 border-t pt-4">
            <div className="flex gap-1" aria-hidden="true">
              {STATUS_FLOW.map((status, index) => (
                <span
                  key={status}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors duration-(--duration-base)",
                    index <= position ? "bg-primary" : "bg-muted"
                  )}
                />
              ))}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              المرحلة <bdi dir="ltr">{formatNumber(position + 1)}</bdi> من{" "}
              <bdi dir="ltr">{formatNumber(STATUS_FLOW.length)}</bdi>: {ORDER_STATUS[shown].label}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {needsPrice && (
            <Button asChild className={cn(primaryButton, "gap-2 sm:flex-1")}>
              <a href="#order-items">
                <ReceiptText aria-hidden className="size-5" strokeWidth={1.75} />
                تسعير الطلبية
              </a>
            </Button>
          )}
          {step && (
            <Button
              type="button"
              disabled={pending}
              className={cn(primaryButton, "sm:flex-1")}
              onClick={() => choose(step.to as OpenStatus)}
            >
              {step.label}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className={cn(outlineButton, !step && !needsPrice && "sm:flex-1")}
            onClick={() => setSheet("statuses")}
          >
            تغيير الحالة
          </Button>
        </div>
        <p role="status" className="sr-only">
          {pending ? "جارٍ حفظ الحالة…" : ""}
        </p>
      </div>

      <SheetFrame open={sheet === "statuses"} onClose={() => setSheet(null)} title="تغيير الحالة">
        <ul className="flex flex-col gap-1">
          {STATUS_FLOW.map((status) => {
            const { label, icon: Icon, mirror } = ORDER_STATUS[status]
            const current = status === shown
            return (
              <li key={status}>
                <button
                  type="button"
                  disabled={current}
                  aria-current={current ? "step" : undefined}
                  onClick={() => choose(status)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start",
                    current ? "bg-accent font-medium text-accent-foreground" : "hover:bg-accent"
                  )}
                >
                  <Icon
                    aria-hidden
                    className={cn("size-5 shrink-0", mirror && "rtl:-scale-x-100")}
                    strokeWidth={1.75}
                  />
                  <span className="flex-1">{label}</span>
                  {current && (
                    <>
                      <Check aria-hidden className="size-5" strokeWidth={1.75} />
                      <span className="sr-only">الحالة الحالية</span>
                    </>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
        {/* Exits from the normal path: separated, and they ask about the money first. */}
        <ul className="mt-4 flex flex-col gap-1 border-t pt-4">
          {CLOSING_STATUSES.filter((status) => status !== shown).map((status) => {
            const { icon: Icon, mirror } = ORDER_STATUS[status]
            return (
              <li key={status}>
                <button
                  type="button"
                  onClick={() => setSheet(status)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start text-destructive hover:bg-destructive-soft"
                >
                  <Icon
                    aria-hidden
                    className={cn("size-5 shrink-0", mirror && "rtl:-scale-x-100")}
                    strokeWidth={1.75}
                  />
                  <span className="flex-1">
                    {status === "cancelled" ? "إلغاء الطلبية" : "تسجيلها كمرتجعة"}
                  </span>
                  <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
                </button>
              </li>
            )
          })}
        </ul>
      </SheetFrame>

      {CLOSING_STATUSES.map((status) => (
        <SheetFrame
          key={status}
          open={sheet === status}
          onClose={() => setSheet(null)}
          title={status === "cancelled" ? "إلغاء الطلبية" : "تسجيل الطلبية كمرتجعة"}
        >
          <CloseOrderForm
            to={status}
            paid={paid}
            today={today}
            onDone={() => setSheet(null)}
          />
        </SheetFrame>
      ))}

      <ConfirmDialog
        open={asking !== null}
        title={isQuote ? "الطلبية بلا سعر بعد" : "العربون لم يكتمل"}
        description={
          asking
            ? `${
                isQuote
                  ? "في الطلبية منتج بانتظار التسعير."
                  : "لم يُسجَّل العربون المطلوب كاملاً."
              } هل تريدين نقلها إلى «${ORDER_STATUS[asking].label}» مع ذلك؟`
            : ""
        }
        confirmLabel="المتابعة مع ذلك"
        onConfirm={() => {
          const to = asking
          setAsking(null)
          if (to) void move(to)
        }}
        onCancel={() => setAsking(null)}
      />
    </div>
  )
}
