"use client"

import { CalendarDays, CirclePause, MapPin, Pencil, Plus } from "lucide-react"
import { useState } from "react"

import { StateBadge } from "@/components/admin/badge"
import { EmptyState } from "@/components/admin/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { BookingRow } from "@/components/admin/workshops/booking-row"
import { BookingSheet } from "@/components/admin/workshops/booking-sheet"
import { PaymentsSheet } from "@/components/admin/workshops/payments-sheet"
import { PublicLink } from "@/components/admin/workshops/public-link"
import { SeatsMeter } from "@/components/admin/workshops/seats-meter"
import { WorkshopSheet } from "@/components/admin/workshops/workshop-sheet"
import { Money } from "@/components/money"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { WorkshopWhen } from "@/components/workshops/when"
import type { Booking, Workshop } from "@/lib/workshops/queries"
import { countBookings } from "@/lib/workshops/text"
import { cn } from "@/lib/utils"

type Sheet =
  | { type: "workshop" }
  | { type: "booking"; id: string | null } // null: a new booking
  | { type: "payments"; id: string }
  | null

export function WorkshopDetail({
  workshop,
  bookings,
  started,
}: {
  workshop: Workshop
  bookings: Booking[]
  started: boolean
}) {
  // Sheets keep an id, not a row, so they follow the fresh data after each save.
  const [sheet, setSheet] = useState<Sheet>(null)
  const close = () => setSheet(null)
  const chosen =
    sheet && "id" in sheet ? (bookings.find((booking) => booking.id === sheet.id) ?? null) : null

  const active = bookings.filter((booking) => !booking.is_cancelled)
  const cancelled = bookings.filter((booking) => booking.is_cancelled)
  const full = workshop.remaining === 0

  const closedReason = !workshop.is_active
    ? "الورشة موقوفة، فلا تقبل الصفحة حجوزات."
    : started
      ? "انتهى موعد التسجيل، فلا تقبل الصفحة حجوزات."
      : full
        ? "اكتملت المقاعد، فلا تقبل الصفحة حجوزات."
        : null

  const addButton = (
    <Button
      type="button"
      className={cn(primaryButton, "gap-2")}
      disabled={full}
      onClick={() => setSheet({ type: "booking", id: null })}
    >
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      حجز جديد
    </Button>
  )

  const list = (rows: Booking[]) => (
    <ul className="divide-y rounded-2xl border bg-card">
      {rows.map((booking) => (
        <BookingRow
          key={booking.id}
          booking={booking}
          onPayments={() => setSheet({ type: "payments", id: booking.id })}
          onEdit={() => setSheet({ type: "booking", id: booking.id })}
        />
      ))}
    </ul>
  )

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={workshop.title}
        back={{ href: "/admin/workshops", label: "الورشات" }}
      />

      <div className="flex flex-col gap-4">
        <div className="flex flex-col divide-y rounded-2xl border bg-card">
          <div className="flex flex-col gap-2 p-4">
            {workshop.is_active ? null : (
              <span>
                <StateBadge icon={CirclePause}>موقوفة</StateBadge>
              </span>
            )}
            <p className="flex items-start gap-2">
              <CalendarDays aria-hidden className="mt-1 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <WorkshopWhen startsAt={workshop.starts_at} endsAt={workshop.ends_at} />
            </p>
            {workshop.place ? (
              <p className="flex items-start gap-2">
                <MapPin aria-hidden className="mt-1 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <bdi className="min-w-0 wrap-anywhere">{workshop.place}</bdi>
              </p>
            ) : null}
            <p>
              <span className="text-muted-foreground">سعر المقعد </span>
              <Money amount={workshop.price_per_seat} className="font-semibold" />
            </p>
            {workshop.notes ? (
              <p className="whitespace-pre-line text-sm text-muted-foreground wrap-anywhere [unicode-bidi:plaintext]">
                {workshop.notes}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className={cn(outlineButton, "mt-1 gap-2 self-start")}
              onClick={() => setSheet({ type: "workshop" })}
            >
              <Pencil aria-hidden className="size-5" strokeWidth={1.75} />
              تعديل الورشة
            </Button>
          </div>
          <div className="p-4">
            <SeatsMeter seats={workshop.seats} booked={workshop.booked} remaining={workshop.remaining} />
          </div>
          <dl className="flex flex-col gap-1 p-4">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">المقبوض</dt>
              <dd className="text-lg font-semibold">
                <Money amount={workshop.collected} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">المتبقي</dt>
              <dd className="text-lg font-semibold">
                <Money amount={workshop.outstanding} />
              </dd>
            </div>
          </dl>
        </div>

        <PublicLink id={workshop.id} enabled={workshop.is_public} closedReason={closedReason} />
      </div>

      <section aria-labelledby="bookings-title" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="bookings-title" className="text-xl font-semibold">
              الحجوزات
            </h2>
            <p className="text-sm text-muted-foreground">{countBookings(active.length)}</p>
          </div>
          {active.length > 0 ? addButton : null}
        </div>
        {active.length === 0 ? (
          <EmptyState
            title="لا حجوزات بعد"
            description="سجّلي من حجزت عبر إنستغرام أو الهاتف، أو شاركي رابط الحجز."
            action={addButton}
          />
        ) : (
          list(active)
        )}
      </section>

      {cancelled.length > 0 ? (
        <section aria-labelledby="cancelled-title" className="mt-8">
          <h2 id="cancelled-title" className="mb-3 text-lg font-semibold">
            حجوزات ملغاة
          </h2>
          {list(cancelled)}
        </section>
      ) : null}

      {sheet?.type === "workshop" ? (
        <WorkshopSheet workshop={workshop} onClose={close} onSaved={close} />
      ) : null}
      {sheet?.type === "booking" && (sheet.id === null || chosen) ? (
        <BookingSheet
          workshopId={workshop.id}
          seatPrice={workshop.price_per_seat}
          booking={chosen}
          onClose={close}
        />
      ) : null}
      {sheet?.type === "payments" && chosen ? (
        <PaymentsSheet booking={chosen} onClose={close} />
      ) : null}
    </div>
  )
}
