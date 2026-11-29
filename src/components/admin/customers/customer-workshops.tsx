// The customer's workshop bookings and what was paid on them, kept apart from her orders.
// Matched by phone number. Server component.
import { ChevronLeft } from "lucide-react"
import Link from "next/link"

import { Section } from "@/components/admin/orders/detail/section"
import { PaymentLine } from "@/components/admin/payment-line"
import { BookingState } from "@/components/admin/workshops/booking-state"
import { Money } from "@/components/money"
import type { CustomerDetail } from "@/lib/customers/queries"
import { countSeats } from "@/lib/finance/text"
import { formatDate } from "@/lib/format-date"
import { countBookings } from "@/lib/workshops/text"

export function CustomerWorkshops({ detail }: { detail: CustomerDetail }) {
  return (
    <Section title="الورشات">
      {detail.bookings.length === 0 ? (
        <p className="text-muted-foreground">لا حجوزات ورشات بهذا الرقم.</p>
      ) : (
        <>
          <dl className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-3 text-sm">
            <div>
              <dt className="sr-only">عدد الحجوزات</dt>
              <dd>{countBookings(detail.bookings.length)}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-muted-foreground">المدفوع على الورشات</dt>
              <dd>
                <Money amount={detail.workshopsPaid} className="font-semibold" />
              </dd>
            </div>
          </dl>

          <ul className="divide-y">
            {detail.bookings.map((booking) => (
              <li key={booking.id} className="py-1">
                <Link
                  href={`/admin/workshops/${booking.workshopId}`}
                  className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
                >
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <span className="font-medium wrap-anywhere">
                      <bdi>{booking.title}</bdi>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatDate(booking.startsAt)}، {countSeats(booking.seats)}
                    </span>
                    <BookingState
                      cancelled={booking.isCancelled}
                      amountDue={booking.amountDue}
                      balance={booking.balance}
                      overpaid={booking.overpaid}
                    />
                  </span>
                  <ChevronLeft
                    aria-hidden
                    className="size-5 shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                </Link>
                {booking.payments.length > 0 ? (
                  <ul aria-label={`دفعات ${booking.title}`} className="ps-4">
                    {booking.payments.map((payment) => (
                      <PaymentLine key={payment.id} payment={payment} />
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}
