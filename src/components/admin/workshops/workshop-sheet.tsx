"use client"

import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"

import { deleteWorkshop, saveWorkshop } from "@/app/admin/workshops/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import {
  MoneyField,
  NumberField,
  SwitchField,
  TextareaField,
  TextField,
} from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import type { Tables } from "@/lib/database.types"
import { shopDate, shopTime } from "@/lib/format-date"
import { workshopSchema } from "@/lib/schemas/workshops"

// Add or edit one workshop. Mounted only while open (see FormSheet).
export function WorkshopSheet({
  workshop,
  onClose,
  onSaved,
}: {
  workshop: Tables<"workshops"> | null
  onClose: () => void
  onSaved: (id: string) => void
}) {
  const router = useRouter()
  const { form, onSubmit, pending } = useSchemaForm(workshopSchema, {
    defaults: {
      id: workshop?.id ?? null,
      title: workshop?.title ?? "",
      date: workshop ? shopDate(workshop.starts_at) : "",
      start_time: workshop ? shopTime(workshop.starts_at) : "",
      end_time: workshop?.ends_at ? shopTime(workshop.ends_at) : "",
      place: workshop?.place ?? "",
      seats: workshop ? String(workshop.seats) : "",
      price_per_seat: workshop ? String(workshop.price_per_seat) : "",
      notes: workshop?.notes ?? "",
      is_active: workshop?.is_active ?? true,
      is_public: workshop?.is_public ?? false,
    },
    action: saveWorkshop,
    success: workshop ? "حُفظت الورشة" : "أُضيفت الورشة",
    onSuccess: ({ id }) => onSaved(id),
  })

  return (
    <FormSheet
      onClose={onClose}
      title={workshop ? "تعديل الورشة" : "ورشة جديدة"}
      submitLabel={workshop ? "حفظ التعديلات" : "إضافة الورشة"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        workshop ? (
          <ConfirmButton
            title="حذف هذه الورشة؟"
            description="تُحذف الورشة وحجوزاتها الملغاة نهائياً."
            action={() => deleteWorkshop({ id: workshop.id })}
            success="حُذفت الورشة"
            onSuccess={() => router.replace("/admin/workshops")}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف الورشة
          </ConfirmButton>
        ) : null
      }
    >
      <TextField control={form.control} name="title" label="عنوان الورشة" maxLength={120} autoComplete="off" />
      <TextField control={form.control} name="date" label="التاريخ" type="date" dir="ltr" autoComplete="off" />
      <div className="grid grid-cols-2 items-start gap-3">
        <TextField control={form.control} name="start_time" label="من الساعة" type="time" dir="ltr" autoComplete="off" />
        <TextField control={form.control} name="end_time" label="إلى" optional type="time" dir="ltr" autoComplete="off" />
      </div>
      <TextField control={form.control} name="place" label="المكان" optional maxLength={200} autoComplete="off" />
      <NumberField control={form.control} name="seats" label="عدد المقاعد" />
      <MoneyField
        control={form.control}
        name="price_per_seat"
        label="سعر المقعد"
        description={
          workshop
            ? "السعر الجديد يخص الحجوزات القادمة فقط."
            : "اكتبي 0 إن كانت الورشة مجانية."
        }
      />
      <TextareaField
        control={form.control}
        name="notes"
        label="تفاصيل الورشة"
        optional
        description="تقرؤها الزبونات في صفحة الحجز."
      />
      <SwitchField
        control={form.control}
        name="is_public"
        label="الحجز عبر الرابط"
        description="صفحة تحجز منها الزبونة مقعدها بنفسها."
      />
      <SwitchField
        control={form.control}
        name="is_active"
        label="الورشة مفعّلة"
        description="الورشة الموقوفة لا تقبل الحجز عبر الرابط."
      />
    </FormSheet>
  )
}
