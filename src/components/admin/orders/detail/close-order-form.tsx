"use client"

// Cancel or return: before anything changes, what happened to the money already received?
import { useState } from "react"

import { closeOrder } from "@/app/admin/orders/actions"
import { useMutation, useOrder } from "@/components/admin/orders/detail/order-context"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { FieldMessage } from "@/components/field-message"
import { AmountInput, DateInput } from "@/components/admin/forms/controls"
import { Money } from "@/components/money"
import { PAYMENT_METHODS, type ClosingStatus } from "@/lib/orders/status"
import type { PaymentMethod } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

const methodChoices = (Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((value) => ({
  value,
  label: PAYMENT_METHODS[value],
}))

export function CloseOrderForm({
  to,
  paid,
  today,
  onDone,
}: {
  to: ClosingStatus
  paid: number
  today: string
  onDone: () => void
}) {
  const { status } = useOrder()
  const { pending, mutate } = useMutation()
  const [decision, setDecision] = useState<"keep" | "refund" | null>(null)
  const [amount, setAmount] = useState<number | null>(paid)
  const [method, setMethod] = useState<PaymentMethod>("cash")
  const [date, setDate] = useState(today)
  const [paymentId] = useState(() => crypto.randomUUID())
  const [error, setError] = useState<{ field: string; message: string } | null>(null)

  const refunding = paid > 0 && decision === "refund"

  async function submit() {
    setError(null)
    if (paid > 0 && !decision) {
      return setError({ field: "decision", message: "اختاري ما حدث بالمبلغ المدفوع." })
    }
    if (refunding && (!amount || amount > paid)) {
      return setError({ field: "amount", message: "اكتبي مبلغاً لا يتجاوز المبلغ المدفوع." })
    }
    if (refunding && (!date || date > today)) {
      return setError({ field: "date", message: "تاريخ الاسترجاع اليوم أو قبله." })
    }
    const closed = await mutate(
      (guarded) =>
        closeOrder({
          ...guarded,
          from: status,
          to,
          refund: refunding ? { id: paymentId, amount: amount!, method, date, note: "" } : null,
        }),
      to === "cancelled" ? "أُلغيت الطلبية" : "سُجّلت الطلبية كمرتجعة"
    )
    if (closed) onDone()
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {paid > 0 ? (
        <>
          <p>
            استلمتِ من هذه الطلبية <Money amount={paid} className="font-semibold" />.
          </p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">ماذا حدث بهذا المبلغ؟</legend>
            {(
              [
                ["keep", "احتفظتُ به", "يبقى ضمن المداخيل."],
                ["refund", "أرجعتُه للزبونة", "يُسجَّل استرجاع يُطرح من المداخيل."],
              ] as const
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  decision === value ? "border-primary bg-accent ring-1 ring-primary" : "border-input"
                )}
              >
                <input
                  type="radio"
                  name={`deposit-${to}`}
                  className="size-5 shrink-0 accent-primary outline-hidden"
                  checked={decision === value}
                  onChange={() => {
                    setDecision(value)
                    setError(null)
                  }}
                />
                <span className="flex flex-col">
                  <span className="font-medium">{label}</span>
                  <span className="text-sm text-muted-foreground">{hint}</span>
                </span>
              </label>
            ))}
            {error?.field === "decision" && <FieldMessage>{error.message}</FieldMessage>}
          </fieldset>
        </>
      ) : (
        <p>
          {to === "cancelled"
            ? "هل تريدين إلغاء هذه الطلبية؟"
            : "هل تريدين تسجيلها كمرتجعة؟"}{" "}
          لم تُسجَّل عليها أي دفعة.
        </p>
      )}

      {refunding && (
        <>
          <AmountInput
            id={`refund-amount-${to}`}
            label="المبلغ المسترجَع"
            value={amount}
            onChange={setAmount}
            error={error?.field === "amount" ? error.message : undefined}
          />
          <ChoiceChips
            name={`refund-method-${to}`}
            legend="طريقة الاسترجاع"
            value={method}
            onChange={setMethod}
            options={methodChoices}
          />
          <DateInput
            id={`refund-date-${to}`}
            label="تاريخ الاسترجاع"
            max={today}
            value={date}
            onChange={setDate}
            error={error?.field === "date" ? error.message : undefined}
          />
        </>
      )}

      <SubmitButton pending={pending} destructive className="w-full">
        {to === "cancelled" ? "تأكيد إلغاء الطلبية" : "تأكيد تسجيل المرتجع"}
      </SubmitButton>
    </form>
  )
}
