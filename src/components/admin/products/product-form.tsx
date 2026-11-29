"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm, useFormState, useWatch, type Path } from "react-hook-form"

import { saveProduct } from "@/app/admin/products/actions"
import { SAVE_BAR_SPACE, SaveBar, SubmitButton } from "@/components/admin/forms/buttons"
import { ErrorSummary, listErrors } from "@/components/admin/forms/error-summary"
import {
  MoneyField,
  NumberField,
  SelectField,
  SwitchField,
  TextareaField,
  TextField,
} from "@/components/admin/forms/fields"
import { applyFieldErrors, useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useUnsavedWarning } from "@/components/admin/forms/use-unsaved-warning"
import { OptionsEditor } from "@/components/admin/products/options-editor"
import { FieldGroup } from "@/components/ui/field"
import { productSchema, type ProductValues } from "@/lib/schemas/catalog"

const LABELS: Record<string, string> = {
  name: "اسم المنتج",
  category_id: "الفئة",
  description: "الوصف",
  base_price: "السعر",
  prep_days: "مدة التحضير",
  internal_notes: "ملاحظة خاصة",
}

// The order of the fields on screen.
const FIELD_ORDER = ["name", "category_id", "description", "base_price", "prep_days", "option_groups", "internal_notes"]
const position = (path: string) => FIELD_ORDER.indexOf(path.split(".")[0])

function labelFor(path: string): string {
  const [head, group, , option, field] = path.split(".")
  if (head !== "option_groups") return LABELS[head] ?? "الخيارات"
  if (group === undefined) return "الخيارات"
  const name = `المجموعة ${Number(group) + 1}`
  if (option === undefined) return name
  return `${name}، الخيار ${Number(option) + 1}${field === "price_delta" ? " (زيادة السعر)" : ""}`
}

// The caller keys this form by its defaults, so a saved product comes back fresh.
export function ProductForm({
  defaults,
  categories,
  groupNames,
}: {
  defaults: ProductValues
  categories: { value: string; label: string }[]
  groupNames: string[]
}) {
  const isNew = defaults.id === null
  const router = useRouter()
  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: defaults,
    shouldFocusError: false, // the summary takes focus
  })
  const { control } = form
  const isQuote = useWatch({ control, name: "is_custom_quote" })
  const { errors, isDirty } = useFormState({ control })
  const [attempt, setAttempt] = useState(0)
  const { run, pending } = useAdminAction()
  useUnsavedWarning(isDirty)

  const onSubmit = form.handleSubmit(
    () => {
      setAttempt(0)
      // The action re-reads what was typed with the same schema.
      const values = form.getValues()
      run(() => saveProduct(values), {
        success: isNew ? "أُضيف المنتج. يمكنكِ الآن إضافة صوره." : "حُفظ المنتج",
        onSuccess: ({ id }) => {
          form.reset(isNew ? defaults : values)
          if (isNew) router.replace(`/admin/products/${id}#photos`)
        },
        onFailure: (result) => applyFieldErrors(form, result.fieldErrors),
      })
    },
    () => setAttempt((count) => count + 1)
  )

  const problems = listErrors(errors)
    .sort((a, b) => position(a.path) - position(b.path))
    .map((error) => ({ ...error, label: labelFor(error.path) }))

  return (
    <form noValidate onSubmit={onSubmit} className={SAVE_BAR_SPACE}>
      <div className="flex flex-col gap-6">
        <ErrorSummary
          problems={problems}
          attempt={attempt}
          onPick={(path) => form.setFocus(path as Path<ProductValues>)}
        />

        <FieldGroup className="rounded-2xl border bg-card p-4">
          <TextField control={control} name="name" label="اسم المنتج" maxLength={120} autoComplete="off" />
          <SelectField control={control} name="category_id" label="الفئة" options={categories} placeholder="اختاري الفئة" />
          <TextareaField control={control} name="description" label="الوصف" optional rows={3} description="يظهر للزبونة في نموذج الطلب." />
        </FieldGroup>

        <FieldGroup className="rounded-2xl border bg-card p-4">
          <SwitchField
            control={control}
            name="is_custom_quote"
            label="السعر حسب الطلب"
            description="لا يظهر سعر، وتصلكِ الطلبية كطلب تسعيرة."
          />
          {isQuote ? null : (
            <MoneyField
              control={control}
              name="base_price"
              label="السعر"
              description={isNew ? undefined : "تغيير السعر يخص الطلبيات القادمة فقط."}
            />
          )}
          <NumberField control={control} name="prep_days" label="مدة التحضير" suffix="يوم" />
        </FieldGroup>

        <OptionsEditor control={control} groupNames={groupNames} />

        <FieldGroup className="rounded-2xl border bg-card p-4">
          <SwitchField control={control} name="is_active" label="ظاهر في نموذج الطلب" />
          <SwitchField
            control={control}
            name="is_wedding"
            label="منتج للأعراس"
            description="يُطلب من الزبونة تاريخ المناسبة."
          />
          <TextareaField control={control} name="internal_notes" label="ملاحظة خاصة" optional rows={2} description="لا تراها الزبونات." />
        </FieldGroup>
      </div>

      <SaveBar>
        <SubmitButton pending={pending} className="w-full">
          {isNew ? "إضافة المنتج" : "حفظ التعديلات"}
        </SubmitButton>
      </SaveBar>
    </form>
  )
}
