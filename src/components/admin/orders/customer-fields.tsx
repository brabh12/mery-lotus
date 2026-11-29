"use client"

// Customer inputs shared by the edit sheet and the new-order form.
import { PhoneInput, TextInput } from "@/components/admin/forms/controls"
import type { CustomerInput } from "@/lib/orders/schemas"

export type Errors<Value> = Partial<Record<keyof Value, string>>

export function CustomerFields({
  idPrefix,
  value,
  errors,
  onChange,
}: {
  idPrefix: string
  value: CustomerInput
  errors: Errors<CustomerInput>
  onChange: (value: CustomerInput) => void
}) {
  return (
    <>
      <TextInput
        id={`${idPrefix}-name`}
        label="اسم الزبونة"
        value={value.name}
        maxLength={120}
        autoComplete="off"
        error={errors.name}
        onChange={(name) => onChange({ ...value, name })}
      />
      <PhoneInput
        id={`${idPrefix}-phone`}
        label="الهاتف"
        value={value.phone}
        error={errors.phone}
        onChange={(phone) => onChange({ ...value, phone })}
      />
      <TextInput
        id={`${idPrefix}-instagram`}
        label="حساب إنستغرام"
        optional
        ltr
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
        value={value.instagram}
        error={errors.instagram}
        onChange={(instagram) => onChange({ ...value, instagram })}
      />
    </>
  )
}
