"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useLayoutEffect, useState, type ReactNode } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import * as z from "zod"

import { saveDetails } from "@/app/admin/orders/actions"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Row, Rows, Section, SectionAction } from "@/components/admin/orders/detail/section"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { CheckRow } from "@/components/admin/forms/choices"
import { DateInput, TextAreaInput, TextInput } from "@/components/admin/forms/controls"
import { SheetFrame } from "@/components/order/sheet-frame"
import { formatNumber, toWesternDigits } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { detailsSchema, type DetailsInput } from "@/lib/orders/schemas"

export function DetailsSection({
  details,
  createdAt,
  source,
  photoRequest,
}: {
  details: DetailsInput
  createdAt: string
  source: "form" | "admin"
  photoRequest: string | null // the customer's description; photos are in PhotosSection
}) {
  const [editing, setEditing] = useState(false)
  useLayoutEffect(() => () => setEditing(false), [])

  return (
    <Section
      title="التفاصيل"
      action={
        <SectionAction label="تعديل" describe="الموعد والملاحظات" onClick={() => setEditing(true)} />
      }
    >
      <Rows>
        <Row label="تاريخ الطلبية">{formatDate(createdAt, "d MMMM yyyy، HH:mm")}</Row>
        <Row label="المصدر">{source === "form" ? "نموذج الطلب" : "أُضيفت يدوياً"}</Row>
        <Row label="موعد الجاهزية">
          {details.due_date ? formatDate(details.due_date) : "لم يُحدَّد"}
        </Row>
        {details.is_wedding && (
          <>
            <Row label="تاريخ المناسبة">
              {details.event_date ? formatDate(details.event_date) : "لم يُحدَّد"}
            </Row>
            {details.guest_count !== null && (
              <Row label="عدد المدعوين">
                <bdi dir="ltr">{formatNumber(details.guest_count)}</bdi>
              </Row>
            )}
          </>
        )}
      </Rows>
      {details.is_wedding && details.theme_notes && (
        <Note title="تفاصيل المناسبة">{details.theme_notes}</Note>
      )}
      {photoRequest && (
        <Note title="طلب بالصورة">
          {photoRequest}
          <span className="mt-1 block text-sm text-muted-foreground">
            صورها في «الصور والوصولات»، وسعرها في سطر «طلب بالصورة».
          </span>
        </Note>
      )}
      {details.notes && <Note title="ملاحظة الزبونة">{details.notes}</Note>}
      {details.internal_notes && <Note title="ملاحظاتكِ">{details.internal_notes}</Note>}

      <SheetFrame open={editing} onClose={() => setEditing(false)} title="الموعد والملاحظات" full>
        <DetailsForm details={details} onDone={() => setEditing(false)} />
      </SheetFrame>
    </Section>
  )
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3 border-t pt-3">
      <h3 className="text-sm text-muted-foreground">{title}</h3>
      <div className="whitespace-pre-line wrap-anywhere">{children}</div>
    </div>
  )
}

const formSchema = z.object({ details: detailsSchema })

function DetailsForm({ details, onDone }: { details: DetailsInput; onDone: () => void }) {
  const { pending, mutate } = useMutation()
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { details },
  })
  const wedding = useWatch({ control: form.control, name: "details.is_wedding" })

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async (data) => {
        const saved = await mutate(
          (guarded) => saveDetails({ ...guarded, details: data.details }),
          "حُفظت التفاصيل"
        )
        if (saved) onDone()
      })}
    >
      <Controller
        control={form.control}
        name="details.due_date"
        render={({ field, fieldState }) => (
          <DateInput
            id="edit-due"
            label="موعد الجاهزية"
            optional
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="details.is_wedding"
        render={({ field }) => (
          <CheckRow checked={field.value} onChange={field.onChange}>
            طلبية توزيعات العروس
          </CheckRow>
        )}
      />
      {wedding && (
        <>
          <Controller
            control={form.control}
            name="details.event_date"
            render={({ field, fieldState }) => (
              <DateInput
                id="edit-event"
                label="تاريخ المناسبة"
                optional
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="details.guest_count"
            render={({ field, fieldState }) => (
              <TextInput
                id="edit-guests"
                label="عدد المدعوين"
                optional
                inputMode="numeric"
                ltr
                value={field.value === null ? "" : String(field.value)}
                onChange={(value) => {
                  const digits = toWesternDigits(value).replace(/\D/g, "").slice(0, 6)
                  field.onChange(digits ? Number(digits) : null)
                }}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="details.theme_notes"
            render={({ field, fieldState }) => (
              <TextAreaInput
                id="edit-theme"
                label="تفاصيل المناسبة"
                optional
                maxLength={1000}
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </>
      )}
      <Controller
        control={form.control}
        name="details.notes"
        render={({ field, fieldState }) => (
          <TextAreaInput
            id="edit-notes"
            label="ملاحظة الزبونة"
            optional
            maxLength={1000}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="details.internal_notes"
        render={({ field, fieldState }) => (
          <TextAreaInput
            id="edit-internal"
            label="ملاحظاتكِ"
            optional
            hint="لا تظهر للزبونة."
            maxLength={2000}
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
