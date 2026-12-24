import type { ReactNode } from "react"

import { MORE_ITEMS } from "@/components/admin/nav-items"
import { PageHeader } from "@/components/admin/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

// Linen blocks in the shape of the content that is coming. Real page titles stay visible.

function Busy({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div aria-busy="true" className={cn("max-w-2xl", className)}>
      <span role="status" className="sr-only">
        جارٍ التحميل…
      </span>
      {children}
    </div>
  )
}

function Sheet({ children }: { children: ReactNode }) {
  return <div className="divide-y rounded-2xl border bg-card" aria-hidden="true">{children}</div>
}

const rows = (count: number) => Array.from({ length: count }, (_, index) => index)

function Lines({ short = "w-2/5", long = "w-4/5" }: { short?: string; long?: string }) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <Skeleton className={cn("h-5", short)} />
      <Skeleton className={cn("h-4", long)} />
    </div>
  )
}

function Chips({ count }: { count: number }) {
  return (
    <div className="mb-4 flex gap-2 overflow-hidden" aria-hidden="true">
      {rows(count).map((row) => (
        <Skeleton key={row} className="h-11 w-24 shrink-0 rounded-full" />
      ))}
    </div>
  )
}

// First load, while the admin check runs and the page is not chosen yet.
export function ShellContentSkeleton() {
  return (
    <Busy>
      <Skeleton className="mb-6 h-8 w-40" aria-hidden="true" />
      <Sheet>
        {rows(3).map((row) => (
          <div key={row} className="flex p-4">
            <Lines />
          </div>
        ))}
      </Sheet>
    </Busy>
  )
}

export function HomeSkeleton() {
  return (
    <Busy>
      <PageHeader title="الرئيسية" description={<Skeleton className="mt-1 h-5 w-44" />} />
      <Sheet>
        {rows(4).map((row) => (
          <div key={row} className="flex p-4">
            <Lines />
          </div>
        ))}
      </Sheet>
    </Busy>
  )
}

export function FinanceSkeleton() {
  return (
    <Busy>
      <PageHeader title="المالية" />
      <Chips count={3} />
      <Sheet>
        {rows(3).map((row) => (
          <div key={row} className="flex h-14 items-center justify-between px-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </Sheet>
      <Skeleton className="mt-6 h-56 w-full rounded-2xl" aria-hidden="true" />
    </Busy>
  )
}

export function MoreSkeleton() {
  return (
    <Busy>
      <PageHeader title="المزيد" />
      <Sheet>
        {rows(MORE_ITEMS.length).map((row) => (
          <div key={row} className="flex h-14 items-center gap-3 px-4">
            <Skeleton className="size-5" />
            <Skeleton className="h-5 w-28" />
          </div>
        ))}
      </Sheet>
    </Busy>
  )
}

export function ListSkeleton({ title }: { title: string }) {
  return (
    <Busy>
      <PageHeader title={title} back={{ href: "/admin/more", label: "المزيد" }} />
      <Sheet>
        {rows(5).map((row) => (
          <div key={row} className="flex items-center gap-4 p-4">
            <Lines long="w-1/2" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </Sheet>
    </Busy>
  )
}

export function FormSkeleton({ title, back }: { title: string; back: { href: string; label: string } }) {
  return (
    <Busy>
      <PageHeader title={title} back={back} />
      <div className="flex flex-col gap-5" aria-hidden="true">
        {rows(4).map((row) => (
          <div key={row} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </Busy>
  )
}
