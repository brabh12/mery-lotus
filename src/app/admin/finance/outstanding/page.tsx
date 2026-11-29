// The orders behind المبالغ المتبقية. A snapshot of today: the period only leads the way back.
import type { Metadata } from "next"

import { RecordRow, RecordsPage } from "@/components/admin/finance/records"
import { StatusChip } from "@/components/admin/orders/status-chip"
import { Money } from "@/components/money"
import { pageParam } from "@/lib/admin/search-params"
import { requireAdmin } from "@/lib/auth/admin"
import { financeHref, parsePeriod } from "@/lib/finance/period"
import { loadOutstanding, loadSummary } from "@/lib/finance/queries"
import { shopToday } from "@/lib/format-date"
import { countOrders } from "@/lib/orders/text"

export const metadata: Metadata = { title: "المبالغ المتبقية" }

export default async function OutstandingPage({
  searchParams,
}: PageProps<"/admin/finance/outstanding">) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const period = parsePeriod(params, shopToday())
  const page = pageParam(params)
  const [summary, orders] = await Promise.all([
    loadSummary(supabase, period),
    loadOutstanding(supabase, page),
  ])

  return (
    <RecordsPage
      title="المبالغ المتبقية"
      description="على كل الطلبيات حتى اليوم، دون الملغاة والمرتجعة"
      period={period}
      total={summary.outstanding}
      totalNote={countOrders(summary.outstanding_count)}
      count={orders.count}
      page={page}
      pageHref={(to) => financeHref("/outstanding", period, to > 1 ? { page: String(to) } : {})}
      emptyMessage="كل الطلبيات المفتوحة مدفوعة."
    >
      {orders.rows.map((order) => (
        <RecordRow
          key={order.id}
          href={`/admin/orders/${order.id}`}
          title={<bdi>{order.customer_name}</bdi>}
          amount={<Money amount={order.balance} />}
        >
          <StatusChip status={order.status} />
          <bdi dir="ltr" className="tabular-nums">
            {order.ref}
          </bdi>
          <span>
            من أصل <Money amount={order.total} />
          </span>
        </RecordRow>
      ))}
    </RecordsPage>
  )
}
