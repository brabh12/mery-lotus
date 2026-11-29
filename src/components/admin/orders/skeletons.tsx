// Linen blocks in the shape of the order screens.
import type { ReactNode } from "react"

import { PageHeader } from "@/components/admin/page-header"
import { Skeleton } from "@/components/ui/skeleton"

const rows = (count: number) => Array.from({ length: count }, (_, index) => index)

function Busy({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div aria-busy="true" className={className}>
      <span role="status" className="sr-only">
        جارٍ التحميل…
      </span>
      {children}
    </div>
  )
}

export function OrderListSkeleton() {
  return (
    <Busy className="max-w-2xl lg:max-w-none">
      <PageHeader title="الطلبيات" />
      <div className="flex flex-col gap-3" aria-hidden="true">
        <div className="flex gap-2">
          <Skeleton className="h-12 flex-1 rounded-lg lg:max-w-md" />
          <Skeleton className="h-12 w-28 rounded-lg" />
        </div>
        <div className="flex gap-2 overflow-hidden py-1">
          {rows(5).map((row) => (
            <Skeleton key={row} className="h-11 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        {rows(4).map((row) => (
          <div key={row} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 lg:p-3">
            <div className="flex justify-between gap-4">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-7 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-4/5 lg:hidden" />
          </div>
        ))}
      </div>
    </Busy>
  )
}

function Card({ lines }: { lines: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <Skeleton className="h-6 w-28" />
      {rows(lines).map((row) => (
        <Skeleton key={row} className="h-5 w-full" />
      ))}
    </div>
  )
}

export function OrderDetailSkeleton() {
  return (
    <Busy className="max-w-2xl lg:max-w-none">
      <div className="flex flex-col gap-4" aria-hidden="true">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-4">
            <Card lines={2} />
            <Card lines={3} />
          </div>
          <div className="flex flex-col gap-4">
            <Card lines={3} />
          </div>
        </div>
      </div>
    </Busy>
  )
}
