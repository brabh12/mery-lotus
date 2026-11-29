"use client"

import { Trash2 } from "lucide-react"
import { useState } from "react"
import { Controller, useWatch } from "react-hook-form"

import { addBookingPayment, removeBookingPayment } from "@/app/admin/workshops/actions"
import { ConfirmButton } from "@/components/admin/forms/confirm-button"
import { MoneyField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { PaymentLine } from "@/components/admin/payment-line"
import { Money } from "@/components/money"
import { focusRing } from "@/components/order/ui"
import type { Tables } from "@/lib/database.types"
import { formatDZD } from "@/lib/format"
import { shopToday } from "@/lib/format-date"
import { PAYMENT_KINDS, PAYMENT_METHODS } from "@/lib/orders/status"
import type { PaymentKind, PaymentMethod } from "@/lib/rpc-types"
import { bookingPaymentSchema } from "@/lib/schemas/workshops"
import type { Booking } from "@/lib/workshops/queries"
import { cn } from "@/lib/utils"

const choices = <Value extends string>(labels: Record<Value, string>) =>
  (Object.keys(labels) as Value[]).map((value) => ({ value, label: <bdi>{labels[value]}</bdi> }))

// What was paid for one booking, and the form for the next payment. Mounted only while open.
export function PaymentsSheet({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const today = shopToday()
  // One id per opening: a repeated submit records the payment once.
  const [id] = useState(() => crypto.randomUUID())

  // The most likely next movement: the rest of the price, or the money back after a cancellation.
  const refunding = booking.is_cancelled && booking.paid > 0
  const suggested = refunding ? booking.paid : booking.balance

  const { form, onSubmit, pending } = useSchemaForm(bookingPaymentSchema, {
    defaults: {
      id,
      booking_id: booking.id,
      kind: (refunding ? "refund" : booking.paid > 0 ? "balance" : "full") as PaymentKind,
      method: "cash" as PaymentMethod,
      amount: suggested > 0 ? String(suggested) : "",
      date: today,
      note: "",
    },
    action: addBookingPayment,
    success: "سُجّلت العملية",
    onSuccess: onClose,
  })

  const kind = useWatch({ control: form.control, name: "kind" })
  const kinds = choices<PaymentKind>(PAYMENT_KINDS).filter(
    (option) => option.value !== "refund" || booking.paid > 0
  )

  return (
    <FormSheet
      onClose={onClose}
      title="دفعات الحجز"
      description={booking.name}
      submitLabel={kind === "refund" ? "تسجيل الاسترجاع" : "تسجيل الدفعة"}
      pending={pending}
      onSubmit={onSubmit}
    >
      <dl className="flex flex-col gap-1 rounded-xl bg-muted p-4">
        {booking.is_cancelled ? null : (
          <Row label="المبلغ المطلوب" amount={booking.amount_due} />
        )}
        <Row label="المقبوض" amount={booking.paid} />
        {booking.is_cancelled ? null : <Row label="المتبقي" amount={booking.balance} strong />}
      </dl>

      {booking.payments.length === 0 ? (
        <p className="text-muted-foreground">لم تُسجَّل أي دفعة بعد.</p>
      ) : (
        <ul className="divide-y border-b">
          {booking.payments.map((payment) => (
            <PaymentLine
              key={payment.id}
              payment={payment}
              action={<RemovePayment payment={payment} bookingId={booking.id} />}
            />
          ))}
        </ul>
      )}

      <Controller
        control={form.control}
        name="kind"
        render={({ field }) => (
          <ChoiceChips<PaymentKind>
            name="booking-payment-kind"
            legend="نوع العملية"
            value={field.value}
            onChange={field.onChange}
            options={kinds}
          />
        )}
      />
      <MoneyField
        control={form.control}
        name="amount"
        label={kind === "refund" ? "المبلغ المسترجَع" : "المبلغ"}
      />
      <Controller
        control={form.control}
        name="method"
        render={({ field }) => (
          <ChoiceChips<PaymentMethod>
            name="booking-payment-method"
            legend="طريقة الدفع"
            value={field.value}
            onChange={field.onChange}
            options={choices<PaymentMethod>(PAYMENT_METHODS)}
          />
        )}
      />
      <TextField control={form.control} name="date" label="التاريخ" type="date" dir="ltr" autoComplete="off" />
      <TextField control={form.control} name="note" label="ملاحظة" optional maxLength={500} autoComplete="off" />
    </FormSheet>
  )
}

function Row({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "font-semibold")}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd>
        <Money amount={amount} />
      </dd>
    </div>
  )
}

function RemovePayment({ payment, bookingId }: { payment: Tables<"payments">; bookingId: string }) {
  return (
    <ConfirmButton
      title="حذف الدفعة"
      description={`حذف دفعة ${PAYMENT_KINDS[payment.kind]} بمبلغ ${formatDZD(payment.amount)}؟ احذفي فقط دفعة سُجّلت خطأً، ولإرجاع المال سجّلي «استرجاع».`}
      confirmLabel="حذف الدفعة"
      action={() => removeBookingPayment({ id: payment.id, booking_id: bookingId })}
      success="حُذفت الدفعة"
      aria-label={`حذف دفعة ${PAYMENT_KINDS[payment.kind]} ${formatDZD(payment.amount)}`}
      className={cn(
        "size-11 shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive",
        focusRing
      )}
    >
      <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
    </ConfirmButton>
  )
}
