import { Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ChartCard, ChartEmpty } from "@/components/admin/finance/chart-card"
import { ExpenseBars } from "@/components/admin/finance/expense-bars"
import { FigureList } from "@/components/admin/finance/figure-list"
import { IncomeDonut, type Slice } from "@/components/admin/finance/income-donut"
import { LedgerSummary } from "@/components/admin/finance/ledger-summary"
import { PeriodPicker } from "@/components/admin/finance/period-picker"
import { TrendChart, type TrendMonth } from "@/components/admin/finance/trend-chart"
import { PageHeader } from "@/components/admin/page-header"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDZD } from "@/lib/format"
import { formatDate, shopToday } from "@/lib/format-date"
import { sourceColor } from "@/lib/finance/colors"
import {
  expensesHref,
  financeHref,
  monthRange,
  parsePeriod,
  periodLabel,
  type Period,
} from "@/lib/finance/period"
import { loadBreakdown, loadCategoryIds, loadSummary, loadTrend } from "@/lib/finance/queries"
import { formatPct } from "@/lib/finance/text"
import { PAYMENT_METHODS } from "@/lib/orders/status"
import type { FinanceBreakdown, FinanceTrend } from "@/lib/rpc-types"

export const metadata: Metadata = { title: "المالية" }

export default async function FinancePage({ searchParams }: PageProps<"/admin/finance">) {
  const { supabase } = await requireAdmin()
  const period = parsePeriod(await searchParams, shopToday())
  const [summary, breakdown, trend, categoryIds] = await Promise.all([
    loadSummary(supabase, period),
    loadBreakdown(supabase, period),
    loadTrend(supabase),
    loadCategoryIds(supabase),
  ])

  return (
    <div className="max-w-2xl lg:max-w-none">
      <PageHeader title="المالية" description={periodLabel(period)} />
      <PeriodPicker period={period} />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-x-6">
        <section aria-label="حصيلة الفترة">
          <LedgerSummary
            summary={summary}
            hrefs={{
              income: financeHref("/income", period),
              expenses: expensesHref(period),
              profit: financeHref("/profit", period),
              outstanding: financeHref("/outstanding", period),
              delivered: financeHref("/delivered", period),
            }}
          />
        </section>

        <IncomeBySource breakdown={breakdown} categoryIds={categoryIds} />
        <ExpensesByCategory breakdown={breakdown} period={period} />
        <IncomeByMethod breakdown={breakdown} period={period} />
        <Trend trend={trend} />
      </div>
    </div>
  )
}

function IncomeBySource({
  breakdown,
  categoryIds,
}: {
  breakdown: FinanceBreakdown
  categoryIds: string[]
}) {
  const sources = breakdown.income_by_source.map((source) => ({
    ...source,
    ...sourceColor(source, categoryIds),
    key: source.category_id ?? source.source,
  }))
  // The database gives no percentages when a source is negative: nothing to draw as shares.
  // Slices follow the color order, so neighbouring colors stay the validated pairs.
  const slices: Slice[] = [...sources]
    .sort((a, b) => a.slot - b.slot || b.amount - a.amount)
    .flatMap((source) =>
      source.pct === null
        ? []
        : [
            {
              key: source.key,
              name: source.name,
              amount: source.amount,
              pct: source.pct,
              fill: source.color,
            },
          ]
    )
  const largest = sources[0] // the database sorts by amount

  return (
    <ChartCard title="المداخيل حسب المصدر">
      {sources.length === 0 ? (
        <ChartEmpty
          message="لا مداخيل في هذه الفترة. تظهر هنا الدفعات المسجّلة على الطلبيات والورشات."
          action={<ActionLink href="/admin/orders">فتح الطلبيات</ActionLink>}
        />
      ) : (
        <>
          {slices.length > 0 ? (
            <IncomeDonut
              slices={slices}
              total={breakdown.income}
              summary={
                largest.pct === null
                  ? "توزيع المداخيل حسب المصدر."
                  : `أكبر مصدر للمداخيل: ${largest.name}، بنسبة ${formatPct(largest.pct)}.`
              }
            />
          ) : (
            <p className="px-4 pt-4 text-pretty text-muted-foreground">
              المبالغ المسترجعة أكبر من المقبوضة في بعض المصادر، لذلك لا نسب ولا رسم لهذه الفترة.
            </p>
          )}
          <div className="mt-2 border-t">
            <FigureList label="المداخيل حسب المصدر" rows={sources} />
          </div>
        </>
      )}
    </ChartCard>
  )
}

function ExpensesByCategory({ breakdown, period }: { breakdown: FinanceBreakdown; period: Period }) {
  const rows = breakdown.expenses_by_category
  return (
    <ChartCard title="المصاريف حسب الفئة">
      {rows.length === 0 ? (
        <ChartEmpty
          message="لا مصاريف في هذه الفترة."
          action={
            <ActionLink href="/admin/expenses/new">
              <Plus aria-hidden className="size-5" strokeWidth={1.75} />
              إضافة مصروف
            </ActionLink>
          }
        />
      ) : (
        <>
          <ExpenseBars
            bars={rows.map((row) => ({
              key: row.category_id,
              name: row.name,
              amount: row.amount,
              pct: row.pct,
            }))}
            summary={`أكبر فئة في المصاريف: ${rows[0].name}، بمبلغ ${formatDZD(rows[0].amount)}.`}
          />
          <div className="border-t">
            <FigureList
              label="المصاريف حسب الفئة"
              rows={rows.map((row) => ({
                key: row.category_id,
                name: row.name,
                amount: row.amount,
                pct: row.pct,
                href: expensesHref(period, row.category_id),
              }))}
            />
          </div>
        </>
      )}
    </ChartCard>
  )
}

function IncomeByMethod({ breakdown, period }: { breakdown: FinanceBreakdown; period: Period }) {
  return (
    <ChartCard title="المداخيل حسب طريقة الدفع">
      {breakdown.income_by_method.length === 0 ? (
        <ChartEmpty message="لا مداخيل في هذه الفترة." />
      ) : (
        <FigureList
          label="المداخيل حسب طريقة الدفع"
          rows={breakdown.income_by_method.map((row) => ({
            key: row.method,
            name: PAYMENT_METHODS[row.method],
            amount: row.amount,
            pct: row.pct,
            href: financeHref("/income", period, { method: row.method }),
          }))}
        />
      )}
    </ChartCard>
  )
}

function Trend({ trend }: { trend: FinanceTrend }) {
  const months: TrendMonth[] = trend.map((month) => {
    const first = `${month.month}-01`
    return {
      key: month.month,
      tick: formatDate(first, "MMMM"),
      label: formatDate(first, "MMMM yyyy"),
      href: financeHref("", { key: "custom", ...monthRange(first) }),
      income: month.income,
      expenses: month.expenses,
      net_profit: month.net_profit,
    }
  })
  const current = months[months.length - 1]
  const empty = months.every((month) => month.income === 0 && month.expenses === 0)

  return (
    <ChartCard
      title="شهراً بشهر"
      description="حتى الشهر الحالي، مهما كانت الفترة المختارة"
      className="lg:col-span-2"
    >
      {empty ? (
        <ChartEmpty
          message="لا حركة مالية في آخر 12 شهراً. يبدأ الرسم مع أول دفعة أو مصروف."
          action={<ActionLink href="/admin/expenses/new">إضافة مصروف</ActionLink>}
        />
      ) : (
        <TrendChart
          months={months}
          summary={`${current.label}: المداخيل ${formatDZD(current.income)}، المصاريف ${formatDZD(current.expenses)}، الربح الصافي ${formatDZD(current.net_profit)}.`}
        />
      )}
    </ChartCard>
  )
}

function ActionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="outline" className={`${outlineButton} gap-2`}>
      <Link href={href}>{children}</Link>
    </Button>
  )
}
