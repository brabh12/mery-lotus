"use client"

// Expenses by category: one series, largest first, bars growing from the right.
import { Bar, BarChart, XAxis, YAxis } from "recharts"

import { Money } from "@/components/money"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { formatPct } from "@/lib/finance/text"

export type ExpenseBar = { key: string; name: string; amount: number; pct: number | null }

const ROW = 44
// SVG text in a right-to-left page anchors from the wrong end, so the chart is laid out
// left-to-right and each Arabic label is embedded as right-to-left text.
const rtl = (text: string) => `‫${text}‬`

export function ExpenseBars({ bars, summary }: { bars: ExpenseBar[]; summary: string }) {
  const height = bars.length * ROW + 8
  return (
    <figure className="px-3 py-2">
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        config={{}}
        dir="ltr"
        initialDimension={{ width: 300, height }}
        className="aspect-auto w-full"
        style={{ height }}
      >
        <BarChart
          data={bars}
          layout="vertical"
          margin={{ top: 4, right: 0, bottom: 4, left: 4 }}
          accessibilityLayer={false}
        >
          <XAxis type="number" dataKey="amount" reversed hide domain={[0, "dataMax"]} />
          <YAxis
            type="category"
            dataKey="name"
            orientation="right"
            width={124}
            tickLine={false}
            axisLine={{ stroke: "var(--chart-grid)" }}
            tickFormatter={rtl}
            interval={0}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)" }}
            content={<BarTooltip />}
            wrapperStyle={{ zIndex: 10 }}
          />
          <Bar
            dataKey="amount"
            fill="var(--chart-expense)"
            barSize={16}
            // Rounded at the data end only; the baseline stays square.
            radius={[0, 4, 4, 0]}
            minPointSize={2}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </figure>
  )
}

function BarTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly { payload?: ExpenseBar }[]
}) {
  const bar = payload?.[0]?.payload
  if (!active || !bar) return null
  return (
    <div dir="rtl" className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-overlay">
      <p className="font-semibold">
        <Money amount={bar.amount} />
      </p>
      <p className="flex gap-2 text-muted-foreground">
        <bdi>{bar.name}</bdi>
        {bar.pct !== null && <bdi dir="ltr">{formatPct(bar.pct)}</bdi>}
      </p>
    </div>
  )
}
