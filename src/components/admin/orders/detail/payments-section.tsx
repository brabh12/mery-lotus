"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Trash2 } from "lucide-react"
import { useLayoutEffect, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { addPayment, removePayment } from "@/app/admin/orders/actions"
import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Section, SectionAction } from "@/components/admin/orders/detail/section"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { AmountInput, DateInput, TextInput } from "@/components/admin/forms/controls"
import { PaymentLine } from "@/components/admin/payment-line"
import { SheetFrame } from "@/components/order/sheet-frame"
import { focusRing } from "@/components/order/ui"
import type { Tables } from "@/lib/database.types"
import { formatDZD } from "@/lib/format"
import { ADMIN_MESSAGES, paymentSchema, type PaymentInput } from "@/lib/orders/schemas"
import { PAYMENT_KINDS, PAYMENT_METHODS } from "@/lib/orders/status"
import type { PaymentKind, PaymentMethod } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

type Suggestion = { kind: PaymentKind; amount: number | null }

export function PaymentsSection({
  payments,
  today,
  paid,
  balance,
  depositRequired,
}: {
  payments: Tables<"payments">[]
  today: string
  paid: number
  balance: number
  depositRequired: number
}) {
  const { pending, mutate } = useMutation()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Tables<"payments"> | null>(null)
  useLayoutEffect(
    () => () => {
      setAdding(false)
      setRemoving(null)
    },
    []
  )

  // The most likely next payment: the deposit first, then the rest.
  const suggestion: Suggestion =
    paid === 0 && depositRequired > 0
      ? { kind: "deposit", amount: depositRequired }
      : { kind: paid === 0 ? "full" : "balance", amount: balance || null }

  async function remove(payment: Tables<"payments">) {
    setRemoving(null)
    await mutate(
      (guarded) => removePayment({ ...guarded, paymentId: payment.id }),
      "حُذفت الدفعة"
    )
  }

  return (
    <Section
      title="الدفعات"
      action={<SectionAction kind="add" label="تسجيل دفعة" onClick={() => setAdding(true)} />}
    >
      {payments.length === 0 ? (
        <p className="text-muted-foreground">لم تُسجَّل أي دفعة بعد.</p>
      ) : (
        <ul className="divide-y">
          {payments.map((payment) => (
            <PaymentLine
              key={payment.id}
              payment={payment}
              action={
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setRemoving(payment)}
                  aria-label={`حذف دفعة ${PAYMENT_KINDS[payment.kind]} ${formatDZD(payment.amount)}`}
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-destructive-soft hover:text-destructive disabled:opacity-50",
                    focusRing
                  )}
                >
                  <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
                </button>
              }
            />
          ))}
        </ul>
      )}

      <SheetFrame open={adding} onClose={() => setAdding(false)} title="تسجيل دفعة" full>
        <PaymentForm
          suggestion={suggestion}
          today={today}
          paid={paid}
          onDone={() => setAdding(false)}
        />
      </SheetFrame>

      <ConfirmDialog
        open={removing !== null}
        title="حذف الدفعة"
        description={
          removing
            ? `حذف دفعة ${PAYMENT_KINDS[removing.kind]} بمبلغ ${formatDZD(removing.amount)}؟ احذفي فقط دفعة سُجّلت خطأً؛ لإرجاع المال سجّلي «استرجاع».`
            : ""
        }
        confirmLabel="حذف الدفعة"
        destructive
        onConfirm={() => removing && remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </Section>
  )
}

const options = <Value extends string>(labels: Record<Value, string>) =>
  (Object.keys(labels) as Value[]).map((value) => ({ value, label: <bdi>{labels[value]}</bdi> }))

function PaymentForm({
  suggestion,
  today,
  paid,
  onDone,
}: {
  suggestion: Suggestion
  today: string
  paid: number
  onDone: () => void
}) {
  const { pending, mutate } = useMutation()
  // One id per opening of the sheet: a repeated submit records the payment once.
  const [id] = useState(() => crypto.randomUUID())
  const form = useForm<PaymentInput>({
    resolver: zodResolver(
      paymentSchema.superRefine((payment, context) => {
        if (payment.date > today) {
          context.addIssue({ code: "custom", path: ["date"], message: ADMIN_MESSAGES.date })
        }
        if (payment.kind === "refund" && payment.amount > paid) {
          context.addIssue({
            code: "custom",
            path: ["amount"],
            message: "مبلغ الاسترجاع أكبر من المبلغ المدفوع.",
          })
        }
      })
    ),
    defaultValues: {
      id,
      kind: suggestion.kind,
      method: "cash",
      amount: suggestion.amount ?? undefined,
      date: today,
      note: "",
    },
  })
  const kind = useWatch({ control: form.control, name: "kind" })
  const kinds = options<PaymentKind>(PAYMENT_KINDS).filter(
    (option) => option.value !== "refund" || paid > 0
  )

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(async (payment) => {
        const saved = await mutate(
          (guarded) => addPayment({ ...guarded, payment }),
          payment.kind === "refund" ? "سُجّل الاسترجاع" : "سُجّلت الدفعة"
        )
        if (saved) onDone()
      })}
    >
      <Controller
        control={form.control}
        name="kind"
        render={({ field }) => (
          <ChoiceChips
            name="payment-kind"
            legend="نوع الدفعة"
            value={field.value}
            onChange={field.onChange}
            options={kinds}
          />
        )}
      />
      <Controller
        control={form.control}
        name="amount"
        render={({ field, fieldState }) => (
          <AmountInput
            id="payment-amount"
            label={kind === "refund" ? "المبلغ المسترجَع" : "المبلغ"}
            value={field.value ?? null}
            onChange={(value) => field.onChange(value ?? undefined)}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="method"
        render={({ field }) => (
          <ChoiceChips<PaymentMethod>
            name="payment-method"
            legend="طريقة الدفع"
            value={field.value}
            onChange={field.onChange}
            options={options<PaymentMethod>(PAYMENT_METHODS)}
          />
        )}
      />
      <Controller
        control={form.control}
        name="date"
        render={({ field, fieldState }) => (
          <DateInput
            id="payment-date"
            label="تاريخ الدفعة"
            max={today}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="note"
        render={({ field, fieldState }) => (
          <TextInput
            id="payment-note"
            label="ملاحظة"
            optional
            maxLength={500}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <SubmitButton pending={pending} className="w-full">
        {kind === "refund" ? "تسجيل الاسترجاع" : "تسجيل الدفعة"}
      </SubmitButton>
    </form>
  )
}
