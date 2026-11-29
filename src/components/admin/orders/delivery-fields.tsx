"use client"

// Delivery inputs shared by the edit sheet and the new-order form: wilaya, commune, type,
// address, company and fee, with the fee of the delivery rates as a suggestion.
import { useEffect, useState } from "react"

import { fetchCommunes } from "@/app/order/actions"
import { suggestDeliveryFee } from "@/app/admin/orders/actions"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { AmountInput, SelectInput, TextAreaInput } from "@/components/admin/forms/controls"
import { Money } from "@/components/money"
import { SearchPicker } from "@/components/order/search-picker"
import { textButton } from "@/components/order/ui"
import { DELIVERY_TYPES } from "@/lib/orders/status"
import type { DeliveryChoices, DeliveryFee } from "@/lib/orders/types"
import type { Commune, DeliveryType } from "@/lib/rpc-types"

export type DeliveryValue = {
  wilaya_code: number | null
  commune_id: number | null
  delivery_type: DeliveryType
  delivery_company_id: string | null
  address: string
}

const NO_DELIVERY = 0 // picker value for "handed over in person"

// null while loading or after a failure.
function useCommunes(wilaya: number | null) {
  const [loaded, setLoaded] = useState<{ wilaya: number; list: Commune[] | null }>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (wilaya === null) return
    let current = true
    fetchCommunes(wilaya)
      .catch(() => null)
      .then((list) => current && setLoaded({ wilaya, list }))
    return () => {
      current = false
    }
  }, [wilaya, attempt])

  const ready = loaded && loaded.wilaya === wilaya ? loaded : undefined
  return {
    communes: ready?.list ?? [],
    loading: wilaya !== null && !ready,
    failed: !!ready && ready.list === null,
    retry: () => {
      setLoaded(undefined)
      setAttempt((n) => n + 1)
    },
  }
}

function useFeeSuggestion(value: DeliveryValue) {
  const { wilaya_code: wilaya, delivery_type: type, delivery_company_id: company } = value
  const key = wilaya === null ? null : `${wilaya}:${type}:${company ?? ""}`
  const [loaded, setLoaded] = useState<{ key: string; quote: DeliveryFee | null }>()

  useEffect(() => {
    if (key === null || wilaya === null) return
    let current = true
    suggestDeliveryFee(wilaya, type, company)
      .catch(() => null)
      .then((quote) => current && setLoaded({ key, quote }))
    return () => {
      current = false
    }
  }, [key, wilaya, type, company])

  return loaded && loaded.key === key ? loaded.quote : null
}

export function DeliveryFields({
  idPrefix,
  choices,
  value,
  onChange,
  fee,
  onFeeChange,
  feeError,
  addressError,
  automaticFee = false,
}: {
  idPrefix: string
  choices: DeliveryChoices
  value: DeliveryValue
  onChange: (value: DeliveryValue) => void
  fee: number | null
  onFeeChange: (fee: number | null) => void
  feeError?: string
  addressError?: string
  // New orders: an empty fee means "take it from the rates".
  automaticFee?: boolean
}) {
  const { communes, loading, failed, retry } = useCommunes(value.wilaya_code)
  const quote = useFeeSuggestion(value)
  const companies = choices.companies.filter(
    (c) => c.is_active || c.id === value.delivery_company_id
  )

  return (
    <>
      <SearchPicker
        id={`${idPrefix}-wilaya`}
        label="الولاية"
        placeholder="بدون توصيل"
        searchLabel="ابحثي عن الولاية"
        value={value.wilaya_code}
        options={[
          { value: NO_DELIVERY, label: "بدون توصيل (تسليم باليد)" },
          ...choices.wilayas.map((w) => ({ value: w.code, label: w.name, code: w.code })),
        ]}
        onSelect={(option) =>
          onChange({
            ...value,
            wilaya_code: option.value === NO_DELIVERY ? null : option.value,
            commune_id: null,
          })
        }
      />
      {value.wilaya_code !== null && (
        <>
          {failed ? (
            <p role="alert" className="text-sm text-destructive">
              تعذّر تحميل البلديات.{" "}
              <button type="button" className={textButton} onClick={retry}>
                إعادة المحاولة
              </button>
            </p>
          ) : (
            (loading || communes.length > 0) && (
              <SearchPicker
                id={`${idPrefix}-commune`}
                label="البلدية"
                placeholder="اختاري البلدية"
                searchLabel="ابحثي عن البلدية"
                loading={loading}
                value={value.commune_id}
                options={communes.map((c) => ({ value: c.id, label: c.name }))}
                onSelect={(option) => onChange({ ...value, commune_id: option.value })}
              />
            )
          )}
          <ChoiceChips
            name={`${idPrefix}-type`}
            legend="طريقة التوصيل"
            value={value.delivery_type}
            onChange={(delivery_type) => onChange({ ...value, delivery_type })}
            options={[
              { value: "office", label: DELIVERY_TYPES.office },
              { value: "home", label: DELIVERY_TYPES.home },
            ]}
          />
          {value.delivery_type === "home" && (
            <TextAreaInput
              id={`${idPrefix}-address`}
              label="العنوان"
              optional
              maxLength={300}
              value={value.address}
              error={addressError}
              onChange={(address) => onChange({ ...value, address })}
            />
          )}
          <SelectInput
            id={`${idPrefix}-company`}
            label="شركة التوصيل"
            value={value.delivery_company_id ?? ""}
            onChange={(id) => onChange({ ...value, delivery_company_id: id || null })}
            options={[
              { value: "", label: automaticFee ? "الشركة الافتراضية" : "لم تُحدَّد" },
              ...companies.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </>
      )}
      <AmountInput
        id={`${idPrefix}-fee`}
        label="رسوم التوصيل"
        optional={automaticFee}
        value={fee}
        onChange={onFeeChange}
        error={feeError}
        placeholder={automaticFee ? "حسب الأسعار" : undefined}
        hint={
          quote &&
          (quote.available ? (
            <span className="flex flex-wrap items-center gap-x-1">
              <span>
                في أسعار التوصيل: <Money amount={quote.fee} />
              </span>
              {fee !== quote.fee && !(automaticFee && fee === null) && (
                <button type="button" className={textButton} onClick={() => onFeeChange(quote.fee)}>
                  استعمال هذا السعر
                </button>
              )}
              {automaticFee && fee === null && <span>(يُحتسب تلقائياً)</span>}
            </span>
          ) : (
            "لا يوجد سعر مسجّل لهذه الولاية وطريقة التوصيل."
          ))
        }
      />
    </>
  )
}
