// The written figures beside a chart: name, share, amount. A row with an address opens its records.
import { ChevronLeft } from "lucide-react"
import Link from "next/link"

import { Money } from "@/components/money"
import { formatPct } from "@/lib/finance/text"

export type Figure = {
  key: string
  name: string
  amount: number
  pct: number | null
  color?: string // swatch matching the chart
  href?: string
}

export function FigureList({ rows, label }: { rows: Figure[]; label: string }) {
  return (
    <ul aria-label={label} className="divide-y">
      {rows.map((row) => {
        const content = (
          <>
            {row.color && (
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-sm"
                style={{ backgroundColor: row.color }}
              />
            )}
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 wrap-anywhere">
                <bdi>{row.name}</bdi>
                {/* The margin sits on a wrapper: inside the left-to-right bdi, "start" flips. */}
                {row.pct !== null && (
                  <span className="ms-2 text-sm text-muted-foreground tabular-nums">
                    <bdi dir="ltr">{formatPct(row.pct)}</bdi>
                  </span>
                )}
              </span>
              <Money amount={row.amount} className="ms-auto font-semibold" />
            </span>
          </>
        )
        const className = "flex min-h-12 items-center gap-3 px-4 py-2"
        return (
          <li key={row.key}>
            {row.href ? (
              <Link
                href={row.href}
                className={`${className} transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent`}
              >
                {content}
                <ChevronLeft
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                  strokeWidth={1.75}
                />
              </Link>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
