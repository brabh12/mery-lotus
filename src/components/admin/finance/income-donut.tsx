"use client"

// Income by source as shares of the whole. The list under it carries the same figures.
import { Pie, PieChart } from "recharts"

import { Money } from "@/components/money"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { formatPct } from "@/lib/finance/text"

export type Slice = { key: string; name: string; amount: number; pct: number; fill: string }

export function IncomeDonut({
  slices,
  total,
  summary,
}: {
  slices: Slice[]
  total: number
  summary: string // one sentence for screen readers
}) {
  return (
    <figure className="relative px-4 pt-4">
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        config={{}}
        initialDimension={{ width: 280, height: 220 }}
        className="aspect-auto h-[220px] w-full"
      >
        {/* The list below is the keyboard and screen-reader route to the figures. */}
        <PieChart accessibilityLayer={false}>
          <ChartTooltip content={<SliceTooltip />} wrapperStyle={{ zIndex: 10 }} />
          <Pie
            data={slices}
            dataKey="amount"
            nameKey="name"
            innerRadius={72}
            outerRadius={104}
            // Counter-clockwise from the top: the reading direction in Arabic.
            startAngle={90}
            endAngle={450}
            stroke="var(--card)"
            strokeWidth={2}
            isAnimationActive={false}
            rootTabIndex={-1}
          />
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-x-0 top-4 flex h-[220px] flex-col items-center justify-center">
        <span className="text-sm text-muted-foreground">المداخيل</span>
        <Money amount={total} className="text-lg font-semibold" />
      </div>
    </figure>
  )
}

function SliceTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly { payload?: Slice }[]
}) {
  const slice = payload?.[0]?.payload
  if (!active || !slice) return null
  return (
    <div dir="rtl" className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-overlay">
      <p className="font-semibold">
        <Money amount={slice.amount} />
      </p>
      <p className="flex items-center gap-2 text-muted-foreground">
        <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: slice.fill }} />
        <bdi>{slice.name}</bdi>
        <bdi dir="ltr">{formatPct(slice.pct)}</bdi>
      </p>
    </div>
  )
}
