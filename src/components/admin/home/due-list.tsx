// What has to be made: late orders first (in brick), then this week's, by ready date.
import Link from "next/link"
import { Fragment } from "react"

import { FlagBadges, StatusChip } from "@/components/admin/orders/status-chip"
import { formatNumber } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import type { DueOrder } from "@/lib/home/queries"
import { dueState } from "@/lib/orders/status"
import { relativeDay, shortDate } from "@/lib/orders/text"
import { cn } from "@/lib/utils"

export function DueList({ orders, today }: { orders: DueOrder[]; today: string }) {
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {orders.map((order) => {
        // The query only returns orders that have a due date.
        const date = order.due_date!
        const due = dueState(order.status, date, today)
        return (
          <li key={order.id}>
            <Link
              href={`/admin/orders/${order.id}`}
              className="flex flex-col gap-2 p-4 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent"
            >
              <span
                className={cn(
                  "text-sm font-semibold tabular-nums",
                  due.overdue ? "text-destructive" : "text-muted-foreground"
                )}
              >
                {formatDate(date, "EEEE")} {shortDate(date, today)} ({relativeDay(due.days)})
              </span>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-lg font-semibold wrap-anywhere">
                  <bdi>{order.customer_name}</bdi>
                </span>
                <StatusChip status={order.status} />
              </span>
              <span className="line-clamp-2 text-sm">
                {order.order_items.map((item, index) => (
                  <Fragment key={index}>
                    {index > 0 && "، "}
                    <bdi>{item.name_snapshot}</bdi> (<bdi dir="ltr">{formatNumber(item.qty)}</bdi>)
                  </Fragment>
                ))}
              </span>
              <FlagBadges
                flags={{ wedding: order.is_wedding, overdue: due.overdue, quote: order.is_quote }}
              />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
