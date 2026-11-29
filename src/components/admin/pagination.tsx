// Previous / next for every paged admin list. Server and client safe.
import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Pagination({
  page,
  pages,
  href,
}: {
  page: number
  pages: number
  href: (page: number) => string
}) {
  if (pages <= 1) return null
  return (
    <nav aria-label="صفحات القائمة" className="mt-4 flex items-center justify-between gap-3">
      {/* Arrows point the reading way: "previous" is to the right in Arabic. */}
      <PageLink href={page > 1 ? href(page - 1) : null}>
        <ChevronRight aria-hidden className="size-5" strokeWidth={1.75} />
        السابقة
      </PageLink>
      <p className="text-sm text-muted-foreground">
        صفحة <bdi dir="ltr">{formatNumber(page)}</bdi> من{" "}
        <bdi dir="ltr">{formatNumber(pages)}</bdi>
      </p>
      <PageLink href={page < pages ? href(page + 1) : null}>
        التالية
        <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
      </PageLink>
    </nav>
  )
}

function PageLink({ href, children }: { href: string | null; children: ReactNode }) {
  const className = cn(outlineButton, "gap-1 px-3.5")
  if (!href) {
    return (
      <Button variant="outline" className={className} disabled>
        {children}
      </Button>
    )
  }
  return (
    <Button asChild variant="outline" className={className}>
      <Link href={href}>{children}</Link>
    </Button>
  )
}
