import { ChevronLeft } from "lucide-react"
import Link from "next/link"

import { countSeats } from "@/lib/finance/text"
import { formatNumber } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import type { TodayWorkshop } from "@/lib/home/queries"

export function TodayWorkshops({ workshops }: { workshops: TodayWorkshop[] }) {
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {workshops.map((workshop) => (
        <li key={workshop.id}>
          <Link
            href={`/admin/workshops/${workshop.id}`}
            className="flex min-h-16 items-center gap-3 p-4 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold wrap-anywhere">
                <bdi>{workshop.title}</bdi>
              </span>
              <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                <span>
                  الساعة{" "}
                  <bdi dir="ltr" className="tabular-nums">
                    {formatDate(workshop.starts_at, "HH:mm")}
                  </bdi>
                </span>
                {workshop.place && <bdi>{workshop.place}</bdi>}
                <span>
                  {workshop.booked === 0
                    ? `لا حجوزات بعد (${countSeats(workshop.seats)})`
                    : `المقاعد المحجوزة: ${formatNumber(workshop.booked)} من ${formatNumber(workshop.seats)}`}
                </span>
              </span>
            </span>
            <ChevronLeft
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
              strokeWidth={1.75}
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
