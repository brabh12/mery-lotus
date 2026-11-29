import type { Metadata } from "next"
import Link from "next/link"

import { LedgerSummary } from "@/components/admin/finance/ledger-summary"
import { DueList } from "@/components/admin/home/due-list"
import { HomeSection, QuietNote } from "@/components/admin/home/home-section"
import { TodayWorkshops } from "@/components/admin/home/today-workshops"
import { WaitingOrders } from "@/components/admin/home/waiting-orders"
import { PageHeader } from "@/components/admin/page-header"
import { textButton } from "@/components/order/ui"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDate, shopToday } from "@/lib/format-date"
import { expensesHref, financeHref, monthRange, type Period } from "@/lib/finance/period"
import { loadSummary } from "@/lib/finance/queries"
import {
  loadDueOrders,
  loadTodayWorkshops,
  loadWaitingOrders,
  WAITING_STATUSES,
} from "@/lib/home/queries"
import { ORDER_STATUS } from "@/lib/orders/status"
import { countOrders } from "@/lib/orders/text"

export const metadata: Metadata = { title: "الرئيسية" }

// Order fixed by docs/DESIGN.md: due work, orders to confirm, today's workshops, month money.
export default async function AdminHomePage() {
  const { supabase } = await requireAdmin()
  // Read after requireAdmin(), so the date is the request's, not the build's.
  const today = shopToday()
  const month: Period = { key: "month", ...monthRange(today) }
  const lastMonth = monthRange(today, -1)

  const [due, waiting, workshops, summary, previous] = await Promise.all([
    loadDueOrders(supabase, today),
    loadWaitingOrders(supabase),
    loadTodayWorkshops(supabase, today),
    loadSummary(supabase, month),
    loadSummary(supabase, lastMonth),
  ])

  return (
    <div className="max-w-2xl lg:max-w-none">
      <PageHeader title="الرئيسية" description={formatDate(new Date(), "EEEE d MMMM yyyy")} />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-x-6">
        <div className="flex min-w-0 flex-col gap-8">
          <HomeSection
            title="المستحقة هذا الأسبوع"
            note={due.count > 0 ? `${countOrders(due.count)}، مع المتأخرة` : undefined}
            link={{ href: "/admin/orders", label: "كل الطلبيات" }}
          >
            {due.rows.length === 0 ? (
              <QuietNote>لا طلبيات للتحضير خلال الأيام السبعة القادمة.</QuietNote>
            ) : (
              <>
                <DueList orders={due.rows} today={today} />
                {due.count > due.rows.length && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    تظهر هنا الأقرب موعداً فقط. الباقي في صفحة الطلبيات.
                  </p>
                )}
              </>
            )}
          </HomeSection>

          <HomeSection
            title="طلبيات تنتظر التأكيد"
            note={waiting.count > 0 ? countOrders(waiting.count) : undefined}
          >
            {waiting.rows.length === 0 ? (
              <QuietNote>لا طلبيات تنتظر التأكيد.</QuietNote>
            ) : (
              <>
                <WaitingOrders orders={waiting.rows} templates={waiting.templates} today={today} />
                {waiting.count > waiting.rows.length && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm">
                    <span className="text-muted-foreground">تظهر الأحدث فقط. للبقية:</span>
                    {WAITING_STATUSES.map((status) => (
                      <Link key={status} href={`/admin/orders?status=${status}`} className={textButton}>
                        {ORDER_STATUS[status].label}
                      </Link>
                    ))}
                  </p>
                )}
              </>
            )}
          </HomeSection>

        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {workshops.length > 0 && (
            <HomeSection title="ورشات اليوم">
              <TodayWorkshops workshops={workshops} />
            </HomeSection>
          )}

          <HomeSection
            title={`حصيلة ${formatDate(month.from, "MMMM")}`}
            link={{ href: "/admin/finance", label: "صفحة المالية" }}
          >
            <LedgerSummary
              summary={summary}
              previous={previous}
              hrefs={{
                income: financeHref("/income", month),
                expenses: expensesHref(month),
                profit: financeHref("/profit", month),
                outstanding: financeHref("/outstanding", month),
              }}
            />
          </HomeSection>
        </div>
      </div>
    </div>
  )
}
