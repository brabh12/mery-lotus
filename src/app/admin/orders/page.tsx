import { Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { EmptyState } from "@/components/admin/empty-state"
import { OrderFiltersBar } from "@/components/admin/orders/order-filters"
import { OrderCards, OrderTable } from "@/components/admin/orders/order-list"
import { StatusTabs } from "@/components/admin/orders/status-tabs"
import { PageHeader } from "@/components/admin/page-header"
import { Pagination } from "@/components/admin/pagination"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/auth/admin"
import {
  NO_FILTERS,
  ordersHref,
  PAGE_SIZE,
  parseFilters,
  sheetFilterCount,
} from "@/lib/orders/filters"
import { listCategories, listOrders } from "@/lib/orders/queries"
import { countOrders } from "@/lib/orders/text"

export const metadata: Metadata = { title: "الطلبيات" }

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const { supabase } = await requireAdmin()
  const filters = parseFilters(await searchParams)
  const [list, categories] = await Promise.all([
    listOrders(supabase, filters),
    listCategories(supabase),
  ])

  const pages = Math.max(1, Math.ceil(list.total / PAGE_SIZE))
  const filtered = !!filters.q || sheetFilterCount(filters) > 0
  const noOrdersAtAll =
    !filtered && !filters.status && filters.page === 1 && list.total === 0

  return (
    <div className="max-w-2xl lg:max-w-none">
      <PageHeader title="الطلبيات" />

      {noOrdersAtAll ? (
        <EmptyState
          title="لا توجد طلبيات بعد"
          description="تظهر هنا طلبيات النموذج، وكل طلبية تضيفينها من رسالة أو مكالمة أو معرض."
          action={
            <Button asChild className={`${primaryButton} gap-2`}>
              <Link href="/admin/orders/new">
                <Plus aria-hidden className="size-5" strokeWidth={1.75} />
                طلبية جديدة
              </Link>
            </Button>
          }
        />
      ) : (
        <OrderFiltersBar
          filters={filters}
          categories={categories}
          today={list.today}
          tabs={<StatusTabs filters={filters} counts={list.counts} />}
        >
          {list.rows.length === 0 ? (
            <NoResult page={filters.page}>
              {filters.page > 1 ? (
                <Button asChild variant="outline" className={outlineButton}>
                  <Link href={ordersHref({ ...filters, page: 1 })}>العودة إلى الصفحة الأولى</Link>
                </Button>
              ) : filtered ? (
                <Button asChild variant="outline" className={outlineButton}>
                  <Link href={ordersHref({ ...NO_FILTERS, status: filters.status })}>
                    مسح البحث والتصفية
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" className={outlineButton}>
                  <Link href={ordersHref(NO_FILTERS)}>عرض كل الطلبيات</Link>
                </Button>
              )}
            </NoResult>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">{countOrders(list.total)}</p>
              <OrderCards rows={list.rows} today={list.today} />
              <OrderTable rows={list.rows} today={list.today} />
            </>
          )}

          {list.rows.length > 0 && (
            <Pagination
              page={filters.page}
              pages={pages}
              href={(page) => ordersHref({ ...filters, page })}
            />
          )}
        </OrderFiltersBar>
      )}
    </div>
  )
}

function NoResult({ page, children }: { page: number; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-10 text-center">
      <p>{page > 1 ? "لا توجد طلبيات في هذه الصفحة." : "لا توجد طلبيات مطابقة."}</p>
      {children}
    </div>
  )
}
