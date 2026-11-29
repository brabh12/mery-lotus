import { CircleCheckBig } from "lucide-react"

import { formatNumber } from "@/lib/format"

// Seats as words and a bar. The words carry the information; the bar is decoration.
// Spans only, so it can sit inside a link or a button.
export function SeatsMeter({
  seats,
  booked,
  remaining,
}: {
  seats: number
  booked: number
  remaining: number
}) {
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="text-muted-foreground tabular-nums">
          المقاعد المحجوزة: <bdi dir="ltr">{formatNumber(booked)}</bdi> من{" "}
          <bdi dir="ltr">{formatNumber(seats)}</bdi>
        </span>
        {remaining === 0 ? (
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CircleCheckBig aria-hidden className="size-4" strokeWidth={1.75} />
            اكتملت المقاعد
          </span>
        ) : (
          <span className="font-medium tabular-nums">
            المتبقية: <bdi dir="ltr">{formatNumber(remaining)}</bdi>
          </span>
        )}
      </span>
      <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.min(100, (booked / seats) * 100)}%` }}
        />
      </span>
    </span>
  )
}
