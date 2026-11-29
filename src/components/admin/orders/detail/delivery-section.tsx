"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Copy } from "lucide-react"
import { useLayoutEffect, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import * as z from "zod"

import { saveDelivery } from "@/app/admin/orders/actions"
import { DeliveryFields } from "@/components/admin/orders/delivery-fields"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Row, Rows, Section, SectionAction } from "@/components/admin/orders/detail/section"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { TextInput } from "@/components/admin/forms/controls"
import { Money } from "@/components/money"
import { SheetFrame } from "@/components/order/sheet-frame"
import { textButton } from "@/components/order/ui"
import { deliverySchema, type DeliveryInput } from "@/lib/orders/schemas"
import { DELIVERY_TYPES } from "@/lib/orders/status"
import type { DeliveryChoices } from "@/lib/orders/types"

export function DeliverySection({
  delivery,
  wilayaName,
  communeName,
  companyName,
  choices,
}: {
  delivery: DeliveryInput
  wilayaName: string | null
  communeName: string | null
  companyName: string | null
  choices: DeliveryChoices
}) {
  const [editing, setEditing] = useState(false)
  useLayoutEffect(() => () => setEditing(false), [])
  const place = [wilayaName, communeName].filter(Boolean).join("، ")

  async function copyTracking() {
    try {
      await navigator.clipboard.writeText(delivery.tracking_number)
      toast.success("نُسخ رقم التتبع")
    } catch {
      toast.error("تعذّر النسخ. حدّدي الرقم وانسخيه.")
    }
  }

  return (
    <Section
      title="التوصيل"
      action={<SectionAction label="تعديل" describe="التوصيل" onClick={() => setEditing(true)} />}
    >
      <Rows>
        {delivery.wilaya_code === null ? (
          <Row label="الطريقة">بدون توصيل</Row>
        ) : (
          <>
            <Row label="الوجهة">{place || "—"}</Row>
            <Row label="الطريقة">{DELIVERY_TYPES[delivery.delivery_type]}</Row>
            {delivery.address && <Row label="العنوان">{delivery.address}</Row>}
            <Row label="الشركة">{companyName ?? "لم تُحدَّد"}</Row>
          </>
        )}
        <Row label="الرسوم">
          <Money amount={delivery.delivery_fee} />
        </Row>
        {delivery.tracking_number && (
          <Row label="رقم التتبع">
            <button
              type="button"
              onClick={copyTracking}
              className={`${textButton} -me-2 text-base`}
            >
              <bdi dir="ltr" className="wrap-anywhere">
                {delivery.tracking_number}
              </bdi>
              <Copy aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
              <span className="sr-only">، نسخ</span>
            </button>
          </Row>
        )}
      </Rows>

      <SheetFrame open={editing} onClose={() => setEditing(false)} title="تعديل التوصيل" full>
        <DeliveryForm delivery={delivery} choices={choices} onDone={() => setEditing(false)} />
      </SheetFrame>
    </Section>
  )
}

const formSchema = z.object({ delivery: deliverySchema })

function DeliveryForm({
  delivery,
  choices,
  onDone,
}: {
  delivery: DeliveryInput
  choices: DeliveryChoices
  onDone: () => void
}) {
  const { pending, mutate } = useMutation()
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { delivery },
  })
  const errors = form.formState.errors.delivery
  const value = useWatch({ control: form.control, name: "delivery" })
  function set(next: Partial<DeliveryInput>) {
    const current = form.getValues("delivery")
    // Switching to "no delivery" removes the fee too (it can still be typed back).
    const dropped = next.wilaya_code === null && current.wilaya_code !== null
    form.setValue(
      "delivery",
      { ...current, ...next, ...(dropped && { delivery_fee: 0 }) },
      { shouldValidate: form.formState.isSubmitted }
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async (data) => {
        const saved = await mutate(
          (guarded) => saveDelivery({ ...guarded, delivery: data.delivery }),
          "حُفظ التوصيل"
        )
        if (saved) onDone()
      })}
    >
      <DeliveryFields
        idPrefix="edit-delivery"
        choices={choices}
        value={value}
        onChange={set}
        // An emptied field is null until typed again; the schema asks for it on save.
        fee={value.delivery_fee}
        onFeeChange={(fee) => set({ delivery_fee: fee as number })}
        feeError={errors?.delivery_fee?.message}
        addressError={errors?.address?.message}
      />
      <Controller
        control={form.control}
        name="delivery.tracking_number"
        render={({ field, fieldState }) => (
          <TextInput
            id="edit-delivery-tracking"
            label="رقم التتبع"
            optional
            ltr
            maxLength={60}
            autoCapitalize="off"
            autoComplete="off"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <SubmitButton pending={pending} className="w-full">حفظ التعديلات</SubmitButton>
    </form>
  )
}
