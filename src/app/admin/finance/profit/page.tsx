// What الربح الصافي is made of: the two lists of records, and the database's result.
import type { Metadata } from "next"

import { RecordRow } from "@/components/admin/finance/records"
import { PageHeader } from "@/components/admin/page-header"
import { Money } from "@/components/money"
import { countExpenses } from "@/lib/admin/count"
import { requireAdmin } from "@/lib/auth/admin"
import { expensesHref, financeHref, parsePeriod, periodLabel } from "@/lib/finance/period"
import { loadSummary } from "@/lib/finance/queries"
import { countPayments, formatPct } from "@/lib/finance/text"
import { shopToday } from "@/lib/format-date"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "الربح الصافي" }

export default async function ProfitPage({ searchParams }: PageProps<"/admin/finance/profit">) {
  const { supabase } = await requireAdmin()
  const period = parsePeriod(await searchParams, shopToday())
  const summary = await loadSummary(supabase, period)
  const loss = summary.net_profit < 0

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="الربح الصافي"
        description={periodLabel(period)}
        back={{ href: financeHref("", period), label: "المالية" }}
      />

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        <RecordRow
          href={financeHref("/income", period)}
          title="المداخيل"
          amount={<Money amount={summary.income} />}
        >
          <span>
            {countPayments(summary.payments_count)}
          </span>
        </RecordRow>
        <RecordRow
          href={expensesHref(period)}
          title="المصاريف"
          amount={<Money amount={summary.expenses} />}
        >
          <span>{countExpenses(summary.expenses_count)}</span>
        </RecordRow>
        <li className="border-t-2 border-t-foreground/30 p-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className={cn("text-lg font-semibold", loss && "text-destructive")}>
              {loss ? "خسارة" : "الربح الصافي"}
            </span>
            <Money
              amount={summary.net_profit}
              className={cn("ms-auto text-3xl font-semibold", loss && "text-destructive")}
            />
          </p>
          {summary.margin_pct !== null && (
            <p className="text-sm text-muted-foreground">
              هامش الربح <bdi dir="ltr">{formatPct(summary.margin_pct)}</bdi> من المداخيل
            </p>
          )}
        </li>
      </ul>

      <p className="mt-3 text-sm text-pretty text-muted-foreground">
        الربح الصافي هو المداخيل ناقص المصاريف. المواد الأولية محسوبة ضمن المصاريف، فلا تُخصم كلفتها
        مرة ثانية من كل منتج.
      </p>
    </div>
  )
}
