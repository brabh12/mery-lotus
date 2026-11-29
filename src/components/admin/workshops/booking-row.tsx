"use client"

import { MessageCircle, Pencil, Phone, Wallet } from "lucide-react"
import { useOptimistic, useTransition } from "react"
import { toast } from "sonner"

import { setAttendance } from "@/app/admin/workshops/actions"
import { FlagBadges } from "@/components/admin/orders/status-chip"
import { BookingState } from "@/components/admin/workshops/booking-state"
import { Money } from "@/components/money"
import { outlineButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import { countSeats } from "@/lib/finance/text"
import { whatsappUrl } from "@/lib/whatsapp"
import type { Booking } from "@/lib/workshops/queries"
import { cn } from "@/lib/utils"

// One booking: who, how many seats, what is paid, and the three things done at the table
// (tick attendance, record money, edit).
export function BookingRow({
  booking,
  onPayments,
  onEdit,
}: {
  booking: Booking
  onPayments: () => void
  onEdit: () => void
}) {
  const whatsapp = whatsappUrl(booking.phone)

  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="font-semibold wrap-anywhere">
            <bdi>{booking.name}</bdi>
          </p>
          <p className="text-sm text-muted-foreground">
            {countSeats(booking.seats)}
            {booking.source === "form" ? "، حجز عبر الرابط" : ""}
          </p>
        </div>
        <span className="flex flex-wrap gap-1.5">
          <FlagBadges flags={{ blacklisted: booking.blacklisted }} />
          {booking.is_cancelled ? null : (
            <BookingState
              cancelled={false}
              amountDue={booking.amount_due}
              balance={booking.balance}
              overpaid={booking.overpaid}
            />
          )}
        </span>
      </div>

      <p className="text-sm">
        {booking.is_cancelled ? (
          <>
            <span className="text-muted-foreground">المبلغ المقبوض </span>
            <Money amount={booking.paid} className="font-semibold" />
          </>
        ) : (
          <>
            <span className="text-muted-foreground">المدفوع </span>
            <Money amount={booking.paid} className="font-semibold" />
            <span className="text-muted-foreground"> من </span>
            <Money amount={booking.amount_due} className="font-semibold" />
          </>
        )}
      </p>

      {booking.notes ? (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          <bdi>{booking.notes}</bdi>
        </p>
      ) : null}

      <div className="-ms-2 flex flex-wrap items-center gap-x-2">
        <a href={`tel:${booking.phone}`} className={textButton}>
          <Phone aria-hidden className="size-4" strokeWidth={1.75} />
          <bdi dir="ltr" className="tabular-nums">
            {booking.phone}
          </bdi>
          <span className="sr-only">اتصال</span>
        </a>
        {whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={textButton}>
            <MessageCircle aria-hidden className="size-4" strokeWidth={1.75} />
            واتساب
          </a>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {booking.is_cancelled ? null : <Attendance booking={booking} />}
        <span className="ms-auto flex gap-2">
          <Button
            type="button"
            variant="outline"
            className={cn(outlineButton, "gap-1.5 px-3")}
            onClick={onPayments}
          >
            <Wallet aria-hidden className="size-4" strokeWidth={1.75} />
            الدفعات
            <span className="sr-only">: {booking.name}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className={cn(outlineButton, "gap-1.5 px-3")}
            onClick={onEdit}
          >
            <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
            تعديل
            <span className="sr-only">: {booking.name}</span>
          </Button>
        </span>
      </div>
    </li>
  )
}

// Saves at once; the tick flips back if saving fails. The whole label is the target.
function Attendance({ booking }: { booking: Booking }) {
  const [attended, setShown] = useOptimistic(booking.attended)
  const [, startTransition] = useTransition()

  function change(next: boolean) {
    startTransition(async () => {
      setShown(next)
      const result = await setAttendance({ id: booking.id, attended: next }).catch(() => ({
        ok: false as const,
        error: ADMIN_MESSAGES.unavailable,
      }))
      if (!result.ok) toast.error(result.error)
    })
  }

  return (
    <label
      className={cn(
        "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2",
        attended
          ? "border-primary bg-accent text-accent-foreground"
          : "border-input bg-card hover:bg-accent"
      )}
    >
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-primary outline-hidden"
        checked={attended}
        onChange={(event) => change(event.target.checked)}
        aria-label={`الحضور: ${booking.name}`}
      />
      الحضور
    </label>
  )
}
