"use client"

import { Pencil, Plus, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useLayoutEffect, useState } from "react"
import { useFormState } from "react-hook-form"

import { deleteCompany, saveCompany } from "@/app/admin/settings/delivery/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { FieldMessage } from "@/components/field-message"
import { SwitchField, TextareaField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { companySchema, type CompanyValues } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

export function AddCompany({ isFirst }: { isFirst: boolean }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  return (
    <>
      <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setOpen(true)}>
        <Plus className="size-5" strokeWidth={1.75} aria-hidden />
        إضافة شركة
      </Button>
      {open ? (
        <CompanySheet
          defaults={{ id: null, name: "", notes: "", is_active: true, is_default: isFirst }}
          onClose={() => setOpen(false)}
          onSaved={(id) => router.push(`/admin/settings/delivery/${id}`)}
        />
      ) : null}
    </>
  )
}

export function EditCompany({ defaults }: { defaults: CompanyValues }) {
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => () => setOpen(false), [])
  return (
    <>
      <Button type="button" variant="outline" className={cn(outlineButton, "gap-2")} onClick={() => setOpen(true)}>
        <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
        بيانات الشركة
      </Button>
      {open ? <CompanySheet defaults={defaults} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function CompanySheet({
  defaults,
  onClose,
  onSaved,
}: {
  defaults: CompanyValues
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const router = useRouter()
  const { id } = defaults
  const { form, onSubmit, pending } = useSchemaForm(companySchema, {
    defaults,
    action: saveCompany,
    success: id ? "حُفظت بيانات الشركة" : "أُضيفت الشركة. أدخلي أسعارها.",
    onSuccess: (saved) => {
      onClose()
      onSaved?.(saved.id)
    },
  })

  const { errors } = useFormState({ control: form.control })

  return (
    <FormSheet
      onClose={onClose}
      title={id ? "بيانات الشركة" : "شركة توصيل جديدة"}
      submitLabel={id ? "حفظ التعديلات" : "إضافة الشركة"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        id ? (
          <ConfirmButton
            title={`حذف «${defaults.name || "هذه الشركة"}»؟`}
            description="تُحذف معها أسعارها لكل الولايات. الشركة المذكورة في طلبيات لا تُحذف."
            action={() => deleteCompany({ id })}
            success="حُذفت الشركة"
            onSuccess={() => router.replace("/admin/settings/delivery")}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف الشركة
          </ConfirmButton>
        ) : null
      }
    >
      <TextField control={form.control} name="name" label="اسم الشركة" maxLength={80} autoComplete="off" />
      <TextareaField control={form.control} name="notes" label="ملاحظة" optional rows={2} />
      <SwitchField control={form.control} name="is_active" label="مفعّلة" description="الشركة المتوقفة لا تظهر أسعارها للزبونات." />
      <SwitchField
        control={form.control}
        name="is_default"
        label="الشركة الافتراضية"
        description="تُستعمل أسعارها في كل ولاية تخدمها."
      />
      <FieldMessage id="company-default-error">{errors.is_default?.message}</FieldMessage>
    </FormSheet>
  )
}
