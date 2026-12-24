"use client"

import { Check, CircleAlert, House, Store } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import {
  Controller,
  useFormState,
  useWatch,
  type FieldPath,
  type UseFormReturn,
} from "react-hook-form"

import { fetchCommunes } from "@/app/order/actions"
import { Money } from "@/components/money"
import { SearchPicker } from "@/components/order/search-picker"
import { control, textArea, textButton } from "@/components/order/ui"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { afterTap } from "@/lib/after-tap"
import { normalizePhoneDZ } from "@/lib/format"
import type { Commune, DeliveryType, PublicCatalog } from "@/lib/rpc-types"
import { type OrderValues, type ValidOrder } from "@/lib/schemas/order"
import { cn } from "@/lib/utils"

export const fieldId = (name: string) => `field-${name.replace(/\./g, "-")}`

// Order of the error summary, with the label each link uses.
const FIELDS: [FieldPath<OrderValues>, string][] = [
  ["customer.name", "الاسم الكامل"],
  ["customer.phone", "رقم الهاتف"],
  ["customer.instagram", "حساب إنستغرام"],
  ["delivery.wilaya_code", "الولاية"],
  ["delivery.commune_id", "البلدية"],
  ["delivery.type", "طريقة التوصيل"],
  ["delivery.address", "العنوان"],
  ["notes", "الملاحظات"],
]

const DELIVERY_CHOICES = [
  { type: "office", label: "إلى مكتب التوصيل", icon: Store },
  { type: "home", label: "إلى المنزل", icon: House },
] as const

// "customer.phone" -> errors.customer.phone.message
function errorMessage(errors: object, path: string): string | undefined {
  const node = path
    .split(".")
    .reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], errors)
  return (node as { message?: string } | undefined)?.message
}

// Loaded lists survive moving between steps.
const communeCache = new Map<number, Commune[]>()

type CommuneState = { code: number; list: Commune[] | null }

export function StepInfo({
  form,
  wilayas,
  attempt,
}: {
  form: UseFormReturn<OrderValues, unknown, ValidOrder>
  wilayas: PublicCatalog["wilayas"]
  attempt: number // increases each time "continue" is refused
}) {
  const { control: formControl, setValue, getValues } = form
  const { errors } = useFormState({ control: formControl })
  const wilayaCode = useWatch({ control: formControl, name: "delivery.wilaya_code" })
  const type = useWatch({ control: formControl, name: "delivery.type" })
  const communeName = useWatch({ control: formControl, name: "delivery.commune_name" })

  const [loaded, setLoaded] = useState<CommuneState | null>(null)
  const [retries, setRetries] = useState(0)

  useEffect(() => {
    if (wilayaCode === null) return
    let cancelled = false
    const cached = communeCache.get(wilayaCode)
    void (cached ? Promise.resolve(cached) : fetchCommunes(wilayaCode))
      .catch(() => null)
      .then((list) => {
        if (cancelled) return
        setLoaded({ code: wilayaCode, list })
        if (!list) return
        communeCache.set(wilayaCode, list)
        const required = list.length > 0
        if (getValues("delivery.commune_required") !== required) {
          setValue("delivery.commune_required", required)
        }
        const current = getValues("delivery.commune_id")
        if (current !== null && !list.some((c) => c.id === current)) {
          setValue("delivery.commune_id", null)
          setValue("delivery.commune_name", "")
        }
      })
    return () => {
      cancelled = true
    }
  }, [wilayaCode, retries, getValues, setValue])

  const communes = loaded && loaded.code === wilayaCode ? loaded : null
  const loadingCommunes = wilayaCode !== null && communes === null
  const loadFailed = communes !== null && communes.list === null
  const hideCommunes = communes?.list?.length === 0

  // Only wilayas that have at least one delivery offer.
  const served = wilayas.filter((w) => w.home_fee !== null || w.office_fee !== null)
  const wilaya = served.find((w) => w.code === wilayaCode)
  const feeOf = (kind: DeliveryType) =>
    kind === "home" ? wilaya?.home_fee : wilaya?.office_fee

  const invalid = FIELDS.map(([name, label]) => ({
    name,
    label,
    message: errorMessage(errors, name),
  })).filter((field) => field.message)

  const summary = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (attempt > 0) summary.current?.focus()
  }, [attempt])

  function selectWilaya(code: number) {
    if (code === wilayaCode) return
    const next = served.find((w) => w.code === code)!
    const options = { shouldDirty: true }
    setValue("delivery.commune_id", null, options)
    setValue("delivery.commune_name", "", options)
    setValue("delivery.commune_required", true, options)
    setValue("delivery.wilaya_code", code, { shouldDirty: true, shouldValidate: true })
    // Keep a choice the new wilaya offers; pick the only offer when there is just one.
    const chosen = getValues("delivery.type")
    const offered = DELIVERY_CHOICES.map((c) => c.type).filter(
      (kind) => (kind === "home" ? next.home_fee : next.office_fee) !== null
    )
    if (offered.length === 1) setValue("delivery.type", offered[0], options)
    else if (chosen && !offered.includes(chosen)) setValue("delivery.type", null, options)
  }

  return (
    <div className="flex flex-col gap-8">
      {attempt > 0 && invalid.length > 0 && (
        <div
          ref={summary}
          tabIndex={-1}
          aria-labelledby="error-summary-title"
          className="rounded-xl border border-destructive bg-destructive-soft p-4 text-destructive-soft-foreground outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <h2 id="error-summary-title" className="flex items-center gap-2 font-semibold">
            <CircleAlert aria-hidden className="size-5 shrink-0" />
            صحّحي ما يلي
          </h2>
          <ul className="mt-1">
            {invalid.map((field) => (
              <li key={field.name}>
                <button
                  type="button"
                  className="min-h-11 w-full text-start text-sm underline underline-offset-4"
                  onClick={() => {
                    const target = document.getElementById(fieldId(field.name))
                    target?.scrollIntoView({ block: "center" })
                    target?.focus({ preventScroll: true })
                  }}
                >
                  {field.label}: {field.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-xl font-semibold">معلومات التواصل</legend>

        <Controller
          control={formControl}
          name="customer.name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={fieldId(field.name)}>الاسم الكامل</FieldLabel>
              <Input
                {...field}
                onBlur={() => afterTap(field.onBlur)}
                id={fieldId(field.name)}
                autoComplete="name"
                maxLength={100}
                className={control}
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.error ? `${fieldId(field.name)}-error` : undefined}
              />
              <FieldError id={`${fieldId(field.name)}-error`} errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          control={formControl}
          name="customer.phone"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={fieldId(field.name)}>رقم الهاتف</FieldLabel>
              <Input
                {...field}
                id={fieldId(field.name)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                maxLength={30}
                className={`${control} text-end tabular-nums`}
                aria-invalid={fieldState.invalid}
                aria-describedby={`${fieldId(field.name)}-help ${fieldId(field.name)}-error`}
                onBlur={() =>
                  afterTap(() => {
                    // Show the number the way it will be saved (+213… becomes 0…).
                    const typed = getValues(field.name)
                    const value = normalizePhoneDZ(typed)
                    if (value !== typed) field.onChange(value)
                    field.onBlur()
                  })
                }
              />
              <FieldDescription id={`${fieldId(field.name)}-help`}>
                رقم محمول نتواصل معكِ عليه لتأكيد الطلبية.
              </FieldDescription>
              <FieldError id={`${fieldId(field.name)}-error`} errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          control={formControl}
          name="customer.instagram"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={fieldId(field.name)}>
                حساب إنستغرام <span className="font-normal text-muted-foreground">(اختياري)</span>
              </FieldLabel>
              <Input
                {...field}
                onBlur={() => afterTap(field.onBlur)}
                id={fieldId(field.name)}
                dir="ltr"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={31}
                className={`${control} text-end`}
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.error ? `${fieldId(field.name)}-error` : undefined}
              />
              <FieldError id={`${fieldId(field.name)}-error`} errors={[fieldState.error]} />
            </Field>
          )}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-xl font-semibold">التوصيل</legend>

        <Controller
          control={formControl}
          name="delivery.wilaya_code"
          render={({ field, fieldState }) => (
            <SearchPicker
              id={fieldId(field.name)}
              label="الولاية"
              placeholder="اختيار الولاية"
              searchLabel="البحث باسم الولاية أو رقمها"
              options={served.map((w) => ({ value: w.code, label: w.name, code: w.code }))}
              value={field.value}
              error={fieldState.error?.message}
              onSelect={(option) => selectWilaya(option.value)}
              onClose={field.onBlur}
            />
          )}
        />

        {!hideCommunes && (
          <Controller
            control={formControl}
            name="delivery.commune_id"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-2">
                <SearchPicker
                  id={fieldId(field.name)}
                  label="البلدية"
                  placeholder={wilayaCode === null ? "اختاري الولاية أولاً" : "اختيار البلدية"}
                  searchLabel="البحث باسم البلدية"
                  options={communes?.list?.map((c) => ({ value: c.id, label: c.name })) ?? []}
                  value={field.value}
                  fallbackLabel={communeName}
                  error={fieldState.error?.message}
                  disabled={wilayaCode === null || loadFailed}
                  loading={loadingCommunes}
                  onSelect={(option) => {
                    setValue("delivery.commune_name", option.label)
                    setValue("delivery.commune_id", option.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }}
                />
                {loadFailed && (
                  <p role="alert" className="flex flex-wrap items-center gap-1 text-sm text-destructive">
                    تعذّر تحميل قائمة البلديات.
                    <button
                      type="button"
                      className={textButton}
                      onClick={() => {
                        setLoaded(null)
                        setRetries((n) => n + 1)
                      }}
                    >
                      إعادة المحاولة
                    </button>
                  </p>
                )}
              </div>
            )}
          />
        )}

        <Controller
          control={formControl}
          name="delivery.type"
          render={({ field, fieldState }) => (
            <fieldset
              id={fieldId(field.name)}
              tabIndex={-1}
              className="flex flex-col gap-2 outline-none"
              aria-describedby={fieldState.error ? `${fieldId(field.name)}-error` : undefined}
            >
              <legend className="mb-2 text-sm font-medium">طريقة التوصيل</legend>
              <div className="grid grid-cols-2 gap-3">
                {DELIVERY_CHOICES.map((choice) => {
                  const fee = feeOf(choice.type)
                  const unavailable = wilaya !== undefined && fee === null
                  const checked = field.value === choice.type
                  const Icon = choice.icon
                  return (
                    <label
                      key={choice.type}
                      className={cn(
                        "relative flex min-h-24 cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-50",
                        checked
                          ? "border-primary bg-accent text-accent-foreground ring-1 ring-primary"
                          : "border-input bg-card hover:bg-accent"
                      )}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={choice.type}
                        className="sr-only"
                        checked={checked}
                        disabled={unavailable}
                        onChange={() => {
                          field.onChange(choice.type)
                          // Clear a refused "continue" error as soon as a choice is made.
                          if (fieldState.error) void form.trigger("delivery.type")
                        }}
                        onBlur={field.onBlur}
                      />
                      <span className="flex items-center justify-between">
                        <Icon aria-hidden className="size-5" />
                        {checked && <Check aria-hidden className="size-4" />}
                      </span>
                      <span className="text-sm font-semibold">{choice.label}</span>
                      <span className="text-sm">
                        {unavailable ? (
                          "غير متاح"
                        ) : fee !== undefined && fee !== null ? (
                          <Money amount={fee} />
                        ) : null}
                      </span>
                    </label>
                  )
                })}
              </div>
              <FieldError
                id={`${fieldId(field.name)}-error`}
                errors={[fieldState.error]}
              />
            </fieldset>
          )}
        />

        {type === "home" && (
          <Controller
            control={formControl}
            name="delivery.address"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={fieldId(field.name)}>عنوان المنزل</FieldLabel>
                <Textarea
                  {...field}
                  onBlur={() => afterTap(field.onBlur)}
                  id={fieldId(field.name)}
                  autoComplete="street-address"
                  maxLength={300}
                  placeholder="الحي، الشارع، رقم المنزل"
                  className={textArea}
                  aria-invalid={fieldState.invalid}
                  aria-describedby={fieldState.error ? `${fieldId(field.name)}-error` : undefined}
                />
                <FieldError id={`${fieldId(field.name)}-error`} errors={[fieldState.error]} />
              </Field>
            )}
          />
        )}

        <Controller
          control={formControl}
          name="notes"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={fieldId(field.name)}>
                ملاحظات <span className="font-normal text-muted-foreground">(اختياري)</span>
              </FieldLabel>
              <Textarea
                {...field}
                onBlur={() => afterTap(field.onBlur)}
                id={fieldId(field.name)}
                maxLength={1000}
                className={textArea}
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.error ? `${fieldId(field.name)}-error` : undefined}
              />
              <FieldError id={`${fieldId(field.name)}-error`} errors={[fieldState.error]} />
            </Field>
          )}
        />
      </fieldset>
    </div>
  )
}
