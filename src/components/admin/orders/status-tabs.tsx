"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"

import { chipClass } from "@/components/chip"
import { formatNumber } from "@/lib/format"
import { ordersHref, type OrderFilters } from "@/lib/orders/filters"
import { ALL_STATUSES, ORDER_STATUS } from "@/lib/orders/status"
import type { OrderStatus } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

// One scrolling row of links; the selected tab is kept in view.
export function StatusTabs({
  filters,
  counts,
}: {
  filters: OrderFilters
  counts: Partial<Record<OrderStatus, number>>
}) {
  const row = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const list = row.current
    const current = list?.querySelector<HTMLElement>("[aria-current]")
    if (!list || !current) return
    // Horizontal only: scrollIntoView would also move the page.
    const offset =
      current.getBoundingClientRect().left +
      current.offsetWidth / 2 -
      (list.getBoundingClientRect().left + list.offsetWidth / 2)
    list.scrollBy({ left: offset })
  }, [filters.status])

  const all = Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0)
  const tabs = [
    { status: null, label: "الكل", count: all },
    ...ALL_STATUSES.map((status) => ({
      status,
      label: ORDER_STATUS[status].label,
      count: counts[status] ?? 0,
    })),
  ]

  return (
    <nav aria-label="حالة الطلبية" className="-mx-4 md:-mx-6 lg:mx-0">
      <ul
        ref={row}
        className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 [scrollbar-width:none] md:px-6 lg:flex-wrap lg:gap-1.5 lg:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const active = filters.status === tab.status
          return (
            <li key={tab.status ?? "all"} className="shrink-0">
              <Link
                href={ordersHref({ ...filters, status: tab.status, page: 1 })}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={chipClass(active, "gap-2 whitespace-nowrap lg:px-3")}
              >
                {tab.label}
                <bdi
                  dir="ltr"
                  className={cn("tabular-nums", !active && "text-muted-foreground")}
                >
                  {formatNumber(tab.count)}
                </bdi>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
