import { CalendarDays, CirclePause, Globe, MapPin } from "lucide-react"
import Link from "next/link"

import { StateBadge } from "@/components/admin/badge"
import { SeatsMeter } from "@/components/admin/workshops/seats-meter"
import { WorkshopWhen } from "@/components/workshops/when"
import { Money } from "@/components/money"
import { focusRing } from "@/components/order/ui"
import type { Workshop } from "@/lib/workshops/queries"
import { cn } from "@/lib/utils"

// One workshop in the list. The whole card opens it.
export function WorkshopCard({ workshop }: { workshop: Workshop }) {
  return (
    <li>
      <Link
        href={`/admin/workshops/${workshop.id}`}
        className={cn(
          "flex flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-accent/50 active:bg-accent",
          focusRing
        )}
      >
        <span className="flex flex-col gap-1">
          <span className="text-lg font-semibold wrap-anywhere">
            <bdi>{workshop.title}</bdi>
          </span>
          <span className="flex items-start gap-2 text-sm text-muted-foreground">
            <CalendarDays aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
            <WorkshopWhen startsAt={workshop.starts_at} endsAt={workshop.ends_at} />
          </span>
          {workshop.place ? (
            <span className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
              <bdi className="min-w-0 wrap-anywhere">{workshop.place}</bdi>
            </span>
          ) : null}
        </span>

        <SeatsMeter seats={workshop.seats} booked={workshop.booked} remaining={workshop.remaining} />

        {workshop.collected > 0 || workshop.outstanding > 0 ? (
          <span className="flex flex-wrap gap-x-4 text-sm">
            <span>
              <span className="text-muted-foreground">المقبوض </span>
              <Money amount={workshop.collected} className="font-semibold" />
            </span>
            {workshop.outstanding > 0 ? (
              <span>
                <span className="text-muted-foreground">المتبقي </span>
                <Money amount={workshop.outstanding} className="font-semibold" />
              </span>
            ) : null}
          </span>
        ) : null}

        {!workshop.is_active || workshop.is_public ? (
          <span className="flex flex-wrap gap-1.5">
            {!workshop.is_active ? <StateBadge icon={CirclePause}>موقوفة</StateBadge> : null}
            {workshop.is_public ? (
              <StateBadge icon={Globe} tone="accent">
                الحجز عبر الرابط
              </StateBadge>
            ) : null}
          </span>
        ) : null}
      </Link>
    </li>
  )
}
