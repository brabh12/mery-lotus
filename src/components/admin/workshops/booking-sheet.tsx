"use client"

import { CircleX, RotateCcw } from "lucide-react"
import { useState } from "react"

import { saveBooking, setBookingCancelled } from "@/app/admin/workshops/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import {
  MoneyField,
  NumberField,
  TextareaField,
  TextField,
} from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatDZD } from "@/lib/format"
import { bookingSchema } from "@/lib/schemas/workshops"
import type { Booking } from "@/lib/workshops/queries"
import { cn } from "@/lib/utils"

// Add or edit one booking. Mounted only while open (see FormSheet).
export function BookingSheet({
  workshopId,
  seatPrice,
  booking,
  onClose,
}: {
  workshopId: string
  seatPrice: number // the workshop's price now, for a new booking
  booking: Booking | null
  onClose: () => void
}) {
  // One id per opening: a repeated submit adds the booking once.
  const [newId] = useState(() => crypto.randomUUID())
  // A booking keeps the seat price it was made at.
  const price = booking?.unit_price ?? seatPrice
  const customAmount = booking !== null && booking.amount_due !== booking.seats * booking.unit_price

  const { form, onSubmit, pending } = useSchemaForm(bookingSchema, {
    defaults: {
      id: booking?.id ?? newId,
      is_new: booking === null,
      workshop_id: workshopId,
      name: booking?.name ?? "",
      phone: booking?.phone ?? "",
      seats: booking ? String(booking.seats) : "1",
      amount_due: customAmount ? String(booking.amount_due) : "",
      notes: booking?.notes ?? "",
    },
    action: saveBooking,
    success: booking ? "حُفظ الحجز" : "أُضيف الحجز",
    onSuccess: onClose,
  })

  return (
    <FormSheet
      onClose={onClose}
      title={booking ? "تعديل الحجز" : "حجز جديد"}
      submitLabel={booking ? "حفظ التعديلات" : "إضافة الحجز"}
      pending={pending}
      onSubmit={onSubmit}
      danger={booking ? <CancelOrRestore booking={booking} onDone={onClose} /> : null}
    >
      <TextField control={form.control} name="name" label="الاسم" maxLength={120} autoComplete="off" />
      <TextField control={form.control} name="phone" label="رقم الهاتف" type="tel" inputMode="tel" dir="ltr" autoComplete="off" />
      <NumberField control={form.control} name="seats" label="عدد المقاعد" />
      <MoneyField
        control={form.control}
        name="amount_due"
        label="المبلغ المطلوب"
        optional
        description={`اتركيه فارغاً ليُحسب: عدد المقاعد × ${formatDZD(price)}.`}
      />
      <TextareaField control={form.control} name="notes" label="ملاحظة" optional rows={2} />
    </FormSheet>
  )
}

// A booking is cancelled, never deleted, so its money stays in the accounts.
function CancelOrRestore({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const { run, pending } = useAdminAction()

  if (booking.is_cancelled) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className={cn(outlineButton, "w-full gap-2")}
        onClick={() =>
          run(() => setBookingCancelled({ id: booking.id, cancelled: false }), {
            success: "أُعيد الحجز",
            onSuccess: onDone,
          })
        }
      >
        <RotateCcw aria-hidden className="size-5 rtl:-scale-x-100" strokeWidth={1.75} />
        إعادة الحجز
      </Button>
    )
  }

  return (
    <ConfirmButton
      title="إلغاء هذا الحجز؟"
      description={
        booking.paid > 0
          ? `تعود المقاعد متاحة، ويبقى المبلغ المقبوض (${formatDZD(booking.paid)}) ضمن المداخيل. إن أعدتِه، سجّلي «استرجاع» من الدفعات.`
          : "تعود المقاعد متاحة للحجز."
      }
      confirmLabel="إلغاء الحجز"
      confirmIcon={CircleX}
      action={() => setBookingCancelled({ id: booking.id, cancelled: true })}
      success="أُلغي الحجز"
      onSuccess={onDone}
      className={dangerTrigger}
    >
      <CircleX className="size-5" strokeWidth={1.75} aria-hidden />
      إلغاء الحجز
    </ConfirmButton>
  )
}
