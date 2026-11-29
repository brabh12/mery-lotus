// The orders behind المبيعات المسلّمة: still marked delivered, delivered within the period.
import type { Metadata } from "next"

import { RecordRow, RecordsPage } from "@/components/admin/finance/records"
import { Money } from "@/components/money"
import { pageParam } from "@/lib/admin/search-params"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDate, shopToday } from "@/lib/format-date"
import { financeHref, parsePeriod, periodLabel } from "@/lib/finance/period"
import { loadDelivered, loadSummary } from "@/lib/finance/queries"
import { countOrders } from "@/lib/orders/text"

export const metadata: Metadata = { title: "المبيعات المسلّمة" }

export default async function DeliveredPage({
  searchParams,
}: PageProps<"/admin/finance/delivered">) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const period = parsePeriod(params, shopToday())
  const page = pageParam(params)
  const [summary, orders] = await Promise.all([
    loadSummary(supabase, period),
    loadDelivered(supabase, period, page),
  ])

  return (
    <RecordsPage
      title="المبيعات المسلّمة"
      description={periodLabel(period)}
      period={period}
      total={summary.delivered_sales}
      totalNote={
        summary.delivered_count > 0
          ? `${countOrders(summary.delivered_count)}، سواء دُفع ثمنها كاملاً أم لا`
          : countOrders(0)
      }
      count={orders.count}
      page={page}
      pageHref={(to) => financeHref("/delivered", period, to > 1 ? { page: String(to) } : {})}
      emptyMessage="لا طلبيات مسلّمة في هذه الفترة."
    >
      {orders.rows.map((order) => (
        <RecordRow
          key={order.id}
          href={`/admin/orders/${order.id}`}
          title={<bdi>{order.customer_name}</bdi>}
          amount={<Money amount={order.total} />}
        >
          <bdi dir="ltr" className="tabular-nums">
            {order.ref}
          </bdi>
          {order.delivered_at && <span>سُلّمت في {formatDate(order.delivered_at)}</span>}
        </RecordRow>
      ))}
    </RecordsPage>
  )
}
