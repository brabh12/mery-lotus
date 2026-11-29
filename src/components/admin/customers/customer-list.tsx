// The customer list: a search, cards on every width (a customer has few facts to compare),
// 20 per page. Server component: links and a plain GET form only.
import { X } from "lucide-react"
import Form from "next/form"
import Link from "next/link"
import type { ReactNode } from "react"

import { FlagBadges } from "@/components/admin/orders/status-chip"
import { EmptyState } from "@/components/admin/empty-state"
import { Pagination } from "@/components/admin/pagination"
import { SearchInput } from "@/components/admin/search-input"
import { SubmitOnChangeSelect } from "@/components/admin/submit-on-change-select"
import { outlineButton, textButton } from "@/components/order/ui"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { countCustomers } from "@/lib/admin/count"
import { CUSTOMER_PAGE_SIZE, CUSTOMER_SORTS, customersHref, type CustomerFilters, type CustomerSort } from "@/lib/customers/filters"
import type { CustomerList as CustomerListData, CustomerRow } from "@/lib/customers/queries"
import { countOrders, shortDate } from "@/lib/orders/text"
import { cn } from "@/lib/utils"

const SORT_LABELS: Record<CustomerSort, string> = {
  recent: "الأحدث طلبية",
  orders: "الأكثر طلبيات",
  paid: "الأكثر دفعاً",
  name: "الاسم",
}

export function CustomerList({
  list,
  filters,
  today,
}: {
  list: CustomerListData
  filters: CustomerFilters
  today: string
}) {
  const filtered = filters.q !== "" || filters.sort !== "recent"
  const pages = Math.max(1, Math.ceil(list.total / CUSTOMER_PAGE_SIZE))

  return (
    <>
      {list.total === 0 && !filtered ? null : (
        <Form
          // Next keeps visited pages alive: new filters start the fields afresh.
          key={JSON.stringify(filters)}
          action="/admin/customers"
          role="search"
          className="mb-4 flex flex-col gap-3"
        >
          <div className="flex gap-2">
            <SearchInput
              name="q"
              aria-label="البحث بالاسم أو الهاتف"
              placeholder="الاسم أو رقم الهاتف"
              defaultValue={filters.q}
              maxLength={80}
              autoComplete="off"
              className="flex-1"
            />
            <Button type="submit" variant="outline" className={cn(outlineButton, "shrink-0 px-4")}>
              بحث
            </Button>
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            <span className="shrink-0">الترتيب</span>
            <span className="min-w-0 flex-1 sm:max-w-64">
              <SubmitOnChangeSelect name="sort" defaultValue={filters.sort} className="font-normal">
                {CUSTOMER_SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {SORT_LABELS[sort]}
                  </option>
                ))}
              </SubmitOnChangeSelect>
            </span>
          </label>
          {filtered ? (
            <Link href="/admin/customers" className={cn(textButton, "-ms-2 w-fit")}>
              <X aria-hidden className="size-4" strokeWidth={1.75} />
              مسح البحث والترتيب
            </Link>
          ) : null}
        </Form>
      )}

      {list.total === 0 ? (
        filtered ? (
          <p className="rounded-2xl border bg-card px-4 py-8 text-center text-muted-foreground">
            لا توجد زبونات تطابق البحث.
          </p>
        ) : (
          <EmptyState
            title="ستظهر زبوناتكِ هنا"
            description="تُضاف الزبونة تلقائياً مع أول طلبية، حسب رقم هاتفها."
          />
        )
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{countCustomers(list.total)}</p>
          <ul className="flex flex-col gap-3">
            {list.rows.map((customer) => (
              <li key={customer.id}>
                <CustomerCard customer={customer} today={today} />
              </li>
            ))}
          </ul>
        </>
      )}

      {list.total > 0 ? (
        <Pagination
          page={filters.page}
          pages={pages}
          href={(page) => customersHref({ ...filters, page })}
        />
      ) : null}
    </>
  )
}

function CustomerCard({ customer, today }: { customer: CustomerRow; today: string }) {
  return (
    <Link
      href={`/admin/customers/${customer.id}`}
      className="flex flex-col gap-2 rounded-2xl border bg-card p-4 transition-colors hover:bg-accent active:bg-accent"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-lg font-semibold wrap-anywhere">{customer.name}</span>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          <bdi dir="ltr">{customer.phone}</bdi>
        </span>
      </span>
      {customer.isBlacklisted ? <FlagBadges flags={{ blacklisted: true }} /> : null}
      <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t pt-3 text-sm">
        <Figure label="الطلبيات">{countOrders(customer.orderCount)}</Figure>
        <Figure label="المدفوع">
          <Money amount={customer.paid} className="font-semibold" />
        </Figure>
        <Figure label="آخر طلبية">
          {customer.lastOrderAt ? (
            <span className="tabular-nums">{shortDate(customer.lastOrderAt, today)}</span>
          ) : (
            <span className="text-muted-foreground">لا طلبيات</span>
          )}
        </Figure>
      </span>
    </Link>
  )
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex flex-col">
      <span className="text-muted-foreground">{label}</span>
      <span>{children}</span>
    </span>
  )
}
