// Cards on phones, a table from lg. Server components: nothing here needs the browser.
import Link from "next/link"
import { Fragment } from "react"

import { Money } from "@/components/money"
import { FlagBadges, StatusChip } from "@/components/admin/orders/status-chip"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatNumber } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { dueState, isClosingStatus } from "@/lib/orders/status"
import { relativeDay, shortDate } from "@/lib/orders/text"
import type { OrderRow } from "@/lib/orders/types"
import type { OrderStatus } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

function view(order: OrderRow, today: string) {
  const due = order.due_date ? dueState(order.status, order.due_date, today) : null
  const open = !isClosingStatus(order.status)
  return {
    due,
    open,
    flags: {
      wedding: order.is_wedding,
      overdue: due?.overdue,
      soon: due?.soon,
      quote: order.is_quote && open,
      overpaid: open && !order.is_quote && order.overpaid > 0,
      blacklisted: order.is_blacklisted,
    },
  }
}

// Open work shows how far the date is; finished orders only show the date.
function DueText({
  order,
  today,
  stacked = false,
}: {
  order: OrderRow
  today: string
  stacked?: boolean // the distance on its own line (table)
}) {
  const { due } = view(order, today)
  if (!order.due_date || !due) return <span className="text-muted-foreground">دون موعد</span>
  return (
    <span className={cn("tabular-nums", due.overdue && "font-medium text-destructive")}>
      {shortDate(order.due_date, today)}
      {(due.overdue || due.soon) &&
        (stacked ? (
          <span className="block">{relativeDay(due.days)}</span>
        ) : (
          ` (${relativeDay(due.days)})`
        ))}
    </span>
  )
}

type MoneyCell = { status: OrderStatus; isQuote: boolean; total: number; balance: number }

// A quote with nothing priced yet has no total to show: "0 دج" would read as free.
export function OrderTotal({ isQuote, total }: Pick<MoneyCell, "isQuote" | "total">) {
  if (isQuote && total === 0) return <span className="text-muted-foreground">بعد التسعير</span>
  return <Money amount={total} />
}

// Finished orders have no open balance; unpriced quotes wait for their price.
export function OrderBalance({ status, isQuote, balance }: Omit<MoneyCell, "total">) {
  if (isClosingStatus(status)) return <span className="text-muted-foreground">—</span>
  if (isQuote) return <span className="text-muted-foreground">بعد التسعير</span>
  if (balance === 0) return <span className="text-success">مدفوعة</span>
  return <Money amount={balance} className="font-semibold" />
}

// Only these fields: spreading the whole row would pass its `ref` (the order reference) as a
// React ref, which a Server Component refuses ("Refs cannot be used in Server Components").
const moneyCell = (order: OrderRow): MoneyCell => ({
  status: order.status,
  isQuote: order.is_quote,
  total: order.total,
  balance: order.balance,
})

// Each name is isolated: Latin product names must not swallow the figures beside them.
function ItemsLine({ order }: { order: OrderRow }) {
  return order.items.map((item, index) => (
    <Fragment key={index}>
      {index > 0 && "، "}
      <bdi>{item.name}</bdi> (<bdi dir="ltr">{formatNumber(item.qty)}</bdi>)
    </Fragment>
  ))
}

export function OrderCards({ rows, today }: { rows: OrderRow[]; today: string }) {
  return (
    <ul className="flex flex-col gap-3 lg:hidden">
      {rows.map((order) => {
        const { flags } = view(order, today)
        return (
          <li key={order.id}>
            <Link
              href={`/admin/orders/${order.id}`}
              className="flex flex-col gap-2 rounded-2xl border bg-card p-4 transition-colors active:bg-accent"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-lg font-semibold wrap-anywhere">
                  {order.customer_name}
                </span>
                <StatusChip status={order.status} />
              </span>
              <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                <bdi dir="ltr" className="tabular-nums">
                  {order.ref}
                </bdi>
                {order.wilaya_name && <span>{order.wilaya_name}</span>}
              </span>
              <span className="line-clamp-2 text-sm">
                <ItemsLine order={order} />
              </span>
              <FlagBadges flags={flags} />
              <span className="mt-1 flex flex-col gap-1 border-t pt-3 text-sm">
                <span>
                  <span className="text-muted-foreground">موعد الجاهزية: </span>
                  <DueText order={order} today={today} />
                </span>
                <span className="flex flex-wrap justify-between gap-x-4">
                  <span>
                    <span className="text-muted-foreground">المجموع: </span>
                    <OrderTotal {...moneyCell(order)} />
                  </span>
                  <span>
                    <span className="text-muted-foreground">المتبقي: </span>
                    <OrderBalance {...moneyCell(order)} />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

const head = "h-11 px-3 text-start text-sm font-medium text-muted-foreground"
const cell = "px-3 py-3 align-top text-sm whitespace-normal"

export function OrderTable({ rows, today }: { rows: OrderRow[]; today: string }) {
  return (
    <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead className={head}>الطلبية</TableHead>
            <TableHead className={head}>المنتجات</TableHead>
            <TableHead className={head}>الحالة</TableHead>
            <TableHead className={head}>موعد الجاهزية</TableHead>
            <TableHead className={cn(head, "text-end")}>المجموع</TableHead>
            <TableHead className={cn(head, "text-end")}>المتبقي</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((order) => {
            const { flags } = view(order, today)
            return (
              // The name link stretches over the whole row.
              <TableRow key={order.id} className="relative hover:bg-accent/50">
                <TableCell className={cell}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                  >
                    {order.customer_name}
                  </Link>
                  <span className="flex flex-wrap gap-x-3 text-muted-foreground tabular-nums">
                    <bdi dir="ltr">{order.ref}</bdi>
                    <bdi dir="ltr">{order.customer_phone}</bdi>
                  </span>
                  <span className="block text-muted-foreground">
                    {formatDate(order.created_at, "d MMMM yyyy")}
                    {order.wilaya_name && `، ${order.wilaya_name}`}
                  </span>
                </TableCell>
                <TableCell className={cn(cell, "max-w-72")}>
                  <span className="line-clamp-2">
                    <ItemsLine order={order} />
                  </span>
                  <FlagBadges flags={flags} className="mt-2" />
                </TableCell>
                <TableCell className={cell}>
                  <StatusChip status={order.status} />
                </TableCell>
                <TableCell className={cell}>
                  <DueText order={order} today={today} stacked />
                </TableCell>
                <TableCell className={cn(cell, "text-end")}>
                  <OrderTotal {...moneyCell(order)} />
                </TableCell>
                <TableCell className={cn(cell, "text-end")}>
                  <OrderBalance {...moneyCell(order)} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
