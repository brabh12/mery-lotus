"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useLayoutEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import * as z from "zod"

import { saveAmounts } from "@/app/admin/orders/actions"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Row, Rows, Section, SectionAction } from "@/components/admin/orders/detail/section"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { AmountInput } from "@/components/admin/forms/controls"
import { Money } from "@/components/money"
import { SheetFrame } from "@/components/order/sheet-frame"
import { textButton } from "@/components/order/ui"
import { amountsSchema, type AmountsInput } from "@/lib/orders/schemas"

type Amounts = {
  subtotal: number
  deliveryFee: number
  discount: number
  total: number
  depositRequired: number
  paid: number
  balance: number
  overpaid: number
}

export function MoneySection({
  amounts,
  suggestedDeposit,
  depositPercent,
  closed,
  unpriced,
  couponCode,
}: {
  amounts: Amounts
  suggestedDeposit: number // from the shop's deposit percentage; 0 when there is none
  depositPercent: number
  closed: boolean // cancelled or returned: nothing more is expected
  unpriced: boolean // a quote with a line still waiting for its price
  couponCode: string | null
}) {
  const [editing, setEditing] = useState(false)
  useLayoutEffect(() => () => setEditing(false), [])
  // Nothing priced yet: "0 دج" would read as free.
  const unknown = unpriced && amounts.subtotal === 0
  const later = <span className="text-muted-foreground">بعد التسعير</span>

  return (
    <Section
      title="الحساب"
      action={
        <SectionAction label="تعديل" describe="الخصم والعربون" onClick={() => setEditing(true)} />
      }
    >
      {unpriced && !closed && (
        <p className="mb-3 rounded-lg bg-info-soft p-3 text-sm text-info-soft-foreground">
          المجموع غير نهائي: في الطلبية منتج بانتظار التسعير.
        </p>
      )}
      <Rows>
        <Row label="مجموع المنتجات">
          {unknown ? later : <Money amount={amounts.subtotal} />}
        </Row>
        <Row label="التوصيل">
          <Money amount={amounts.deliveryFee} />
        </Row>
        {amounts.discount > 0 && (
          <Row label="الخصم">
            <bdi dir="ltr">−</bdi> <Money amount={amounts.discount} />
          </Row>
        )}
        {couponCode && (
          <Row label="كود التخفيض">
            <bdi dir="ltr">{couponCode}</bdi>
          </Row>
        )}
        <Row label="المجموع" strong className="border-t pt-2">
          {unknown ? later : <Money amount={amounts.total} />}
        </Row>
        <Row label="العربون المطلوب">
          {unknown && amounts.depositRequired === 0 ? (
            later
          ) : (
            <Money amount={amounts.depositRequired} />
          )}
        </Row>
        <Row label="المدفوع">
          <Money amount={amounts.paid} />
        </Row>
        {!closed && !unpriced && (
          <Row label={amounts.overpaid > 0 ? "دفع زائد" : "المتبقي"}>
            <Money
              amount={amounts.overpaid > 0 ? amounts.overpaid : amounts.balance}
              className={amounts.overpaid > 0 ? "font-semibold text-warning" : "font-semibold"}
            />
          </Row>
        )}
      </Rows>
      {couponCode && !closed && (
        <p className="mt-3 text-sm text-muted-foreground">
          حُسب خصم الكود على المنتجات عند الطلب. إن غيّرتِ المنتجات، راجعي مبلغ الخصم من «تعديل».
        </p>
      )}

      <SheetFrame open={editing} onClose={() => setEditing(false)} title="الخصم والعربون">
        <AmountsForm
          values={{ discount: amounts.discount, deposit_required: amounts.depositRequired }}
          suggestedDeposit={suggestedDeposit}
          depositPercent={depositPercent}
          onDone={() => setEditing(false)}
        />
      </SheetFrame>
    </Section>
  )
}

const formSchema = z.object({ amounts: amountsSchema })

function AmountsForm({
  values,
  suggestedDeposit,
  depositPercent,
  onDone,
}: {
  values: AmountsInput
  suggestedDeposit: number
  depositPercent: number
  onDone: () => void
}) {
  const { pending, mutate } = useMutation()
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { amounts: values },
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async (data) => {
        const saved = await mutate(
          (guarded) => saveAmounts({ ...guarded, amounts: data.amounts }),
          "حُفظ الحساب"
        )
        if (saved) onDone()
      })}
    >
      <Controller
        control={form.control}
        name="amounts.discount"
        render={({ field, fieldState }) => (
          <AmountInput
            id="edit-discount"
            label="الخصم"
            value={field.value}
            // No discount is zero, not an empty field.
            onChange={(value) => field.onChange(value ?? 0)}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="amounts.deposit_required"
        render={({ field, fieldState }) => (
          <AmountInput
            id="edit-deposit"
            label="العربون المطلوب"
            value={field.value}
            onChange={(value) => field.onChange(value ?? 0)}
            error={fieldState.error?.message}
            hint={
              suggestedDeposit > 0 && field.value !== suggestedDeposit ? (
                <span className="flex flex-wrap items-center gap-x-1">
                  <span>
                    <bdi dir="ltr">{depositPercent}%</bdi> من المنتجات:{" "}
                    <Money amount={suggestedDeposit} />
                  </span>
                  <button
                    type="button"
                    className={textButton}
                    onClick={() => field.onChange(suggestedDeposit)}
                  >
                    استعماله
                  </button>
                </span>
              ) : undefined
            }
          />
        )}
      />
      <SubmitButton pending={pending} className="w-full">حفظ التعديلات</SubmitButton>
    </form>
  )
}
