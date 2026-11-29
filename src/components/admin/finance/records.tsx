// Layout of the record lists behind each figure: the database's total on top, then one page of rows.
import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { PageHeader } from "@/components/admin/page-header"
import { Pagination } from "@/components/admin/pagination"
import { Money } from "@/components/money"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { financeHref, type Period } from "@/lib/finance/period"
import { RECORDS_PAGE_SIZE } from "@/lib/finance/queries"

export function RecordsPage({
  title,
  description,
  period,
  total,
  totalNote,
  filters,
  count,
  page,
  pageHref,
  emptyMessage,
  children,
}: {
  title: string
  description: string
  period: Period
  total: number // from the finance functions
  totalNote: ReactNode
  filters?: ReactNode
  count: number // records matching the list
  page: number
  pageHref: (page: number) => string
  emptyMessage: string
  children: ReactNode[]
}) {
  const pages = Math.max(1, Math.ceil(count / RECORDS_PAGE_SIZE))

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={title}
        description={description}
        back={{ href: financeHref("", period), label: "المالية" }}
      />
      {filters}

      <div className="mb-4 rounded-2xl border bg-card p-4">
        <p className="text-3xl font-semibold">
          <Money amount={total} />
        </p>
        <p className="text-sm text-muted-foreground">{totalNote}</p>
      </div>

      {children.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-10 text-center">
          <p className="max-w-[36ch] text-pretty">
            {page > 1 ? "لا توجد سجلات في هذه الصفحة." : emptyMessage}
          </p>
          {page > 1 && (
            <Button asChild variant="outline" className={outlineButton}>
              <Link href={pageHref(1)}>العودة إلى الصفحة الأولى</Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{children}</ul>
      )}

      {children.length > 0 && <Pagination page={page} pages={pages} href={pageHref} />}
    </div>
  )
}

// Title and amount on the first line, details under them. The whole row opens the record.
export function RecordRow({
  href,
  title,
  amount,
  children,
}: {
  href: string
  title: ReactNode
  amount: ReactNode
  children: ReactNode
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 font-semibold wrap-anywhere">{title}</span>
            <span className="ms-auto font-semibold">{amount}</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {children}
          </span>
        </span>
        <ChevronLeft
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
        />
      </Link>
    </li>
  )
}
