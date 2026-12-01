// The customer's orders, newest first, and what she has paid in total. Server component.
import { ChevronLeft } from "lucide-react"
import Link from "next/link"

import { Section } from "@/components/admin/orders/detail/section"
import { OrderBalance, OrderTotal } from "@/components/admin/orders/order-list"
import { StatusChip } from "@/components/admin/orders/status-chip"
import { outlineButton } from "@/components/order/ui"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/format-date"
import { countOrders } from "@/lib/orders/text"
import type { CustomerDetail } from "@/lib/customers/queries"
import { cn } from "@/lib/utils"

export function CustomerOrders({ detail }: { detail: CustomerDetail }) {
  return (
    <Section title="الطلبيات">
      <dl className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-3 text-sm">
        <div>
          {/* The count already says "طلبيات": the term is for screen readers. */}
          <dt className="sr-only">عدد الطلبيات</dt>
          <dd>{countOrders(detail.orders.length)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">المدفوع على الطلبيات</dt>
          <dd>
            <Money amount={detail.paid} className="font-semibold" />
          </dd>
        </div>
      </dl>

      {detail.orders.length === 0 ? (
        <p className="pt-3 text-muted-foreground">لا طلبيات مسجّلة بهذا الرقم بعد.</p>
      ) : (
        <ul className="divide-y">
          {detail.orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/admin/orders/${order.id}`}
                className="-mx-2 flex flex-col gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
              >
                <span className="flex items-start justify-between gap-3">
                  <bdi dir="ltr" className="font-medium tabular-nums">
                    {order.ref}
                  </bdi>
                  <StatusChip status={order.status} />
                </span>
                <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                  <span className="text-muted-foreground">{formatDate(order.createdAt)}</span>
                  <span>
                    <span className="text-muted-foreground">المجموع </span>
                    <OrderTotal isQuote={order.isQuote} total={order.total} />
                  </span>
                </span>
                <span className="text-sm">
                  <span className="text-muted-foreground">المتبقي: </span>
                  <OrderBalance status={order.status} isQuote={order.isQuote} balance={order.balance} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <Button asChild variant="outline" className={cn(outlineButton, "w-full gap-2")}>
          <Link href={`/admin/orders?q=${encodeURIComponent(detail.phone)}`}>
            كل طلبياتها في القائمة
            <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
        </Button>
      </div>
    </Section>
  )
}
