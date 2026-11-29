import { CalendarDays, Paperclip } from "lucide-react"
import type { ReactNode } from "react"

import { StateBadge } from "@/components/admin/badge"
import { focusRing } from "@/components/order/ui"
import { Money } from "@/components/money"
import { countExpenses } from "@/lib/admin/count"
import { formatDate } from "@/lib/format-date"
import type { ExpenseRecord } from "@/lib/expenses/queries"
import { cn } from "@/lib/utils"

export type ExpenseMonth = {
  key: string // "YYYY-MM"
  label: string
  total: number
  rows: ExpenseRecord[]
}

// The month's header: name, count and total. The total is the sum of the rows shown.
export function MonthGroup({ month, children }: { month: ExpenseMonth; children: ReactNode }) {
  const headingId = `month-${month.key}`
  return (
    <section aria-labelledby={headingId} className="mt-8 first:mt-0">
      <header className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col">
          <h2 id={headingId} className="text-xl font-semibold">
            {month.label}
          </h2>
          <p className="text-sm text-muted-foreground">{countExpenses(month.rows.length)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          المجموع <Money amount={month.total} className="font-semibold text-foreground" />
        </p>
      </header>
      {children}
    </section>
  )
}

// One expense as a card: the whole card opens it. Amount is at the end, dates before it.
export function ExpenseRow({ expense, onOpen }: { expense: ExpenseRecord; onOpen: () => void }) {
  const detail = [expense.supplier, expense.note].filter(Boolean).join(" · ")
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "flex min-h-16 w-full items-start gap-3 rounded-2xl border bg-card px-4 py-3 text-start transition-colors hover:bg-accent active:bg-accent",
          focusRing
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <span className="text-sm text-muted-foreground">{formatDate(expense.date)}</span>
          <span className="font-medium wrap-anywhere">{expense.category_name}</span>
          {detail ? <span className="text-sm text-muted-foreground wrap-anywhere">{detail}</span> : null}
          {expense.workshop_title ? (
            <span className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <CalendarDays aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
              <bdi className="min-w-0 wrap-anywhere">{expense.workshop_title}</bdi>
            </span>
          ) : null}
          {expense.receipt_path ? (
            <span className="pt-0.5">
              <StateBadge icon={Paperclip}>وصل مرفق</StateBadge>
            </span>
          ) : null}
        </span>
        <Money amount={expense.amount} className="shrink-0 text-base font-semibold" />
      </button>
    </li>
  )
}
