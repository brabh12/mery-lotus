// The period's money as one sheet, read top to bottom (docs/DESIGN.md, "Ledger summary"):
// income, expenses, a rule, net profit. Every row opens the records behind its figure.
// Figures are shown as the database returns them; the comparison only says which is larger.
import { ArrowDown, ArrowUp, ChevronLeft, Equal } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { Money } from "@/components/money"
import { countExpenses } from "@/lib/admin/count"
import { countPayments, formatPct } from "@/lib/finance/text"
import { countOrders } from "@/lib/orders/text"
import type { FinanceSummary } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

type Hrefs = {
  income: string
  expenses: string
  profit: string
  outstanding: string
  delivered?: string // the row is left out without it
}

export function LedgerSummary({
  summary,
  previous,
  hrefs,
}: {
  summary: FinanceSummary
  previous?: FinanceSummary // last month, written out under the figures it explains
  hrefs: Hrefs
}) {
  const loss = summary.net_profit < 0

  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      <Row
        href={hrefs.income}
        label="المداخيل"
        value={<Money amount={summary.income} />}
        notes={[
          countPayments(summary.payments_count),
          summary.refunds > 0 && (
            <>
              بعد خصم استرجاع <Money amount={summary.refunds} />
            </>
          ),
          previous && <Comparison now={summary.income} before={previous.income} />,
        ]}
      />
      <Row
        href={hrefs.expenses}
        label="المصاريف"
        value={<Money amount={summary.expenses} />}
        notes={[
          countExpenses(summary.expenses_count),
          previous && <Comparison now={summary.expenses} before={previous.expenses} />,
        ]}
      />
      <li className="border-t-2 border-t-foreground/30">
        <Link href={hrefs.profit} className={cn(rowClass, "flex-col items-stretch gap-1 py-4")}>
          <span className="flex items-center gap-2">
            <span className={cn("flex-1 text-lg font-semibold", loss && "text-destructive")}>
              {loss ? "خسارة" : "الربح الصافي"}
            </span>
            <Chevron />
          </span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Money
              amount={summary.net_profit}
              className={cn("text-3xl font-semibold", loss && "text-destructive")}
            />
            <span className="text-sm text-muted-foreground">
              {summary.margin_pct === null ? (
                "لا هامش ربح دون مداخيل"
              ) : (
                <>
                  هامش الربح <bdi dir="ltr">{formatPct(summary.margin_pct)}</bdi>
                </>
              )}
            </span>
          </span>
          {previous && (
            <span className="text-sm text-muted-foreground">
              <Comparison now={summary.net_profit} before={previous.net_profit} />
            </span>
          )}
        </Link>
      </li>
      <Row
        href={hrefs.outstanding}
        label="المبالغ المتبقية"
        value={<Money amount={summary.outstanding} />}
        notes={[
          summary.outstanding_count > 0
            ? `${countOrders(summary.outstanding_count)}، حتى اليوم`
            : "لا مبالغ متبقية حتى اليوم",
        ]}
        className="border-t-8 border-t-muted"
      />
      {hrefs.delivered && (
        <Row
          href={hrefs.delivered}
          label="المبيعات المسلّمة"
          value={<Money amount={summary.delivered_sales} />}
          notes={[
            summary.delivered_count > 0
              ? countOrders(summary.delivered_count)
              : "لا طلبيات مسلّمة في هذه الفترة",
          ]}
        />
      )}
    </ul>
  )
}

const rowClass =
  "flex min-h-14 px-4 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent"

function Chevron() {
  // Points the way forward in Arabic.
  return (
    <ChevronLeft aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
  )
}

function Row({
  href,
  label,
  value,
  notes,
  className,
}: {
  href: string
  label: string
  value: ReactNode
  notes: ReactNode[]
  className?: string
}) {
  return (
    <li className={className}>
      <Link href={href} className={cn(rowClass, "flex-col items-stretch justify-center")}>
        <span className="flex items-center gap-2">
          <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{label}</span>
            <span className="text-xl font-semibold">{value}</span>
          </span>
          <Chevron />
        </span>
        {notes.filter(Boolean).map((note, index) => (
          <span key={index} className="text-sm text-muted-foreground">
            {note}
          </span>
        ))}
      </Link>
    </li>
  )
}

function Comparison({ now, before }: { now: number; before: number }) {
  const [Icon, words] =
    now > before
      ? [ArrowUp, "أعلى من الشهر الماضي"]
      : now < before
        ? [ArrowDown, "أقل من الشهر الماضي"]
        : [Equal, "مثل الشهر الماضي"]
  return (
    <span className="flex items-start gap-1.5">
      <Icon aria-hidden className="mt-1 size-3.5 shrink-0" strokeWidth={1.75} />
      <span>
        {words}
        {now !== before && (
          <>

            ، وكان <Money amount={before} />
          </>
        )}
      </span>
    </span>
  )
}
