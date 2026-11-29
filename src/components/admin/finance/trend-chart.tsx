"use client"

// Income, expenses and net profit month by month. Time runs right to left; each series has its
// own line style as well as its own color, and the figures are written out underneath.
import { Check, ChevronLeft } from "lucide-react"
import Link from "next/link"
import { useState, useSyncExternalStore } from "react"
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"

import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

export type TrendMonth = {
  key: string // "YYYY-MM"
  tick: string // "نوفمبر"
  label: string // "نوفمبر 2026"
  href: string // the month's own finance page
  income: number
  expenses: number
  net_profit: number
}

const SERIES = [
  { key: "income", label: "المداخيل", color: "var(--chart-income)", dash: undefined },
  { key: "expenses", label: "المصاريف", color: "var(--chart-expense)", dash: "6 4" },
  { key: "net_profit", label: "الربح الصافي", color: "var(--chart-profit)", dash: "2 4" },
] as const

// A month below zero is a loss, said in words and not by color alone.
const seriesLabel = (series: (typeof SERIES)[number], value: number) =>
  series.key === "net_profit" && value < 0 ? "خسارة" : series.label

const SPANS = [
  { months: 6, label: "6 أشهر" },
  { months: 12, label: "12 شهراً" },
] as const

// Axis ticks only ("12 ألف"); exact figures are in the tooltip and the list.
const compact = new Intl.NumberFormat("ar-DZ", {
  notation: "compact",
  numberingSystem: "latn",
  maximumFractionDigits: 1,
})
// The chart is laid out left-to-right (SVG text anchors); Arabic labels are embedded.
const rtl = (text: string) => `‫${text}‬`

// From here twelve month names fit side by side.
const WIDE = "(min-width: 640px)"
const isWide = () => window.matchMedia(WIDE).matches
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export function TrendChart({ months, summary }: { months: TrendMonth[]; summary: string }) {
  const [span, setSpan] = useState<6 | 12>(6)
  const shown = months.slice(-span)
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false)
  // A wide chart names every month. A phone names every second or third one, counted back from
  // the newest so that it is always named.
  const every = wide ? 1 : span === 6 ? 2 : 3
  const ticks = shown
    .filter((_, index) => (shown.length - 1 - index) % every === 0)
    .map((month) => month.tick)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <ul aria-label="مفتاح الرسم" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {SERIES.map((series) => (
            <li key={series.key} className="flex items-center gap-2">
              <LineKey color={series.color} dash={series.dash} />
              {series.label}
            </li>
          ))}
        </ul>
        <div role="group" aria-label="مدى الرسم" className="flex gap-2">
          {SPANS.map((option) => (
            <button
              key={option.months}
              type="button"
              aria-pressed={span === option.months}
              onClick={() => setSpan(option.months)}
              className={chipClass(span === option.months)}
            >
              {span === option.months && (
                <Check aria-hidden className="size-4" strokeWidth={1.75} />
              )}
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <figure className="px-2 py-3">
        <figcaption className="sr-only">{summary}</figcaption>
        <ChartContainer
          config={{}}
          dir="ltr"
          initialDimension={{ width: 320, height: 240 }}
          className="aspect-auto h-60 w-full"
        >
          {/* The list below is the keyboard and screen-reader route to the figures. */}
          <LineChart
            data={shown}
            margin={{ top: 8, right: 0, bottom: 0, left: 8 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="tick"
              reversed
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              ticks={ticks}
              interval={0}
              // Time runs right to left: the left padding keeps the newest label whole.
              padding={{ left: 20, right: 8 }}
              tickFormatter={rtl}
            />
            <YAxis
              orientation="right"
              // Room for "‎-1,3 مليون" on a 360px phone.
              width={76}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              // The default domain starts at zero and reaches below it for a loss.
              tickFormatter={(value: number) => rtl(compact.format(value))}
            />
            <ReferenceLine y={0} stroke="var(--input)" />
            <ChartTooltip
              cursor={{ stroke: "var(--input)" }}
              content={<MonthTooltip />}
              wrapperStyle={{ zIndex: 10 }}
            />
            {SERIES.map((series) => (
              <Line
                key={series.key}
                dataKey={series.key}
                type="linear"
                stroke={series.color}
                strokeWidth={2}
                strokeDasharray={series.dash}
                dot={{ r: 4, fill: series.color, stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: series.color, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ChartContainer>
      </figure>

      <details className="group border-t">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-medium text-primary hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <ChevronLeft
            aria-hidden
            className="size-5 transition-transform group-open:-rotate-90"
            strokeWidth={1.75}
          />
          أرقام الأشهر
        </summary>
        {/* Newest first, like every other list of records. */}
        <ul className="divide-y border-t">
          {[...shown].reverse().map((month) => (
            <li key={month.key}>
              <Link
                href={month.href}
                className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent"
              >
                <span className="font-semibold">{month.label}</span>
                {SERIES.map((series) => (
                  <span key={series.key} className="flex justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">
                      {seriesLabel(series, month[series.key])}
                    </span>
                    <Money
                      amount={month[series.key]}
                      className={cn(month[series.key] < 0 && "text-destructive")}
                    />
                  </span>
                ))}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

function LineKey({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg aria-hidden width="28" height="8" className="shrink-0">
      <line x1="0" y1="4" x2="28" y2="4" stroke={color} strokeWidth="2.5" strokeDasharray={dash} />
    </svg>
  )
}

function MonthTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly { payload?: TrendMonth }[]
}) {
  const month = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <div dir="rtl" className="min-w-52 rounded-lg border bg-popover px-3 py-2 text-sm shadow-overlay">
      <p className="mb-1 font-semibold">{month.label}</p>
      {SERIES.map((series) => (
        <p key={series.key} className="flex items-center gap-2">
          <LineKey color={series.color} dash={series.dash} />
          <span className="flex-1 text-muted-foreground">
            {seriesLabel(series, month[series.key])}
          </span>
          <Money amount={month[series.key]} className="font-semibold" />
        </p>
      ))}
    </div>
  )
}
