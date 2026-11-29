// Orders to answer: open, confirm, call or write on WhatsApp without leaving the home screen.
import { MessageCircle, Phone, ReceiptText } from "lucide-react"
import Link from "next/link"

import { ConfirmOrderButton } from "@/components/admin/home/confirm-order-button"
import { FlagBadges, StatusChip } from "@/components/admin/orders/status-chip"
import { Money } from "@/components/money"
import { outlineButton, secondaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatDZD } from "@/lib/format"
import { formatDate, shopDate } from "@/lib/format-date"
import type { WaitingOrder } from "@/lib/home/queries"
import { fillTemplate } from "@/lib/orders/templates"
import { relativeDay } from "@/lib/orders/text"
import { cn } from "@/lib/utils"
import { whatsappUrl } from "@/lib/whatsapp"

// The matching template, filled in. A quote has no figures yet, so its chat opens empty.
function message(order: WaitingOrder, templates: Map<string, string>): string | undefined {
  if (order.is_quote) return undefined
  const body = templates.get(
    order.status === "awaiting_deposit" ? "deposit_request" : "order_received"
  )
  if (!body) return undefined
  return fillTemplate(body, {
    name: order.customer_name,
    ref: order.ref,
    total: formatDZD(order.total),
    balance: formatDZD(order.balance),
    date: order.due_date ? formatDate(order.due_date) : "",
  })
}

export function WaitingOrders({
  orders,
  templates,
  today,
}: {
  orders: WaitingOrder[]
  templates: Map<string, string>
  today: string
}) {
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((order) => {
        const chat = whatsappUrl(order.customer_phone, message(order, templates))
        const received = shopDate(order.created_at)
        const days = Math.round((Date.parse(received) - Date.parse(today)) / 86_400_000)
        return (
          <li key={order.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
            <Link
              href={`/admin/orders/${order.id}`}
              className="flex flex-col gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-lg font-semibold wrap-anywhere">
                  <bdi>{order.customer_name}</bdi>
                </span>
                <StatusChip status={order.status} />
              </span>
              <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                <bdi dir="ltr" className="tabular-nums">
                  {order.ref}
                </bdi>
                <span>وصلت {relativeDay(days)}</span>
                {/* A quote has no figure: its badge and button say what comes next. */}
                {!order.is_quote && (
                  <Money amount={order.total} className="font-semibold text-foreground" />
                )}
              </span>
              <FlagBadges flags={{ wedding: order.is_wedding, quote: order.is_quote }} />
            </Link>

            {/* Stacked on a phone, one row of three from lg. */}
            <div className="flex flex-col gap-2 lg:flex-row">
              {order.is_quote ? (
                // A quote is priced before it can be confirmed.
                <Button asChild variant="secondary" className={cn(secondaryButton, "gap-2 lg:flex-1")}>
                  <Link href={`/admin/orders/${order.id}`}>
                    <ReceiptText aria-hidden className="size-5" strokeWidth={1.75} />
                    تسعير الطلبية
                  </Link>
                </Button>
              ) : (
                <ConfirmOrderButton
                  orderId={order.id}
                  status={order.status as "new" | "awaiting_deposit"}
                  name={order.customer_name}
                  depositMissing={order.depositMissing}
                />
              )}
              <div className="flex gap-2 lg:contents">
                <Button asChild variant="outline" className={cn(outlineButton, "flex-1 gap-2")}>
                  <a href={`tel:${order.customer_phone}`}>
                    <Phone aria-hidden className="size-5" strokeWidth={1.75} />
                    اتصال
                    <span className="sr-only"> بـ {order.customer_name}</span>
                  </a>
                </Button>
                {chat && (
                  <Button asChild variant="outline" className={cn(outlineButton, "flex-1 gap-2")}>
                    <a href={chat} target="_blank" rel="noreferrer">
                      <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                      واتساب
                      <span className="sr-only"> إلى {order.customer_name}</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
