"use client"

import { Check, CircleAlert } from "lucide-react"
import { useState } from "react"

import { chipClass } from "@/components/chip"
import { FieldMessage } from "@/components/field-message"
import { Money } from "@/components/money"
import { FileUpload } from "@/components/order/file-upload"
import { OldPrice } from "@/components/order/old-price"
import { ProductMedia } from "@/components/order/product-media"
import { QtyStepper } from "@/components/order/qty-stepper"
import { SheetFrame } from "@/components/order/sheet-frame"
import { control, primaryButton, textArea } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { clientText } from "@/lib/client-text"
import { toWesternDigits } from "@/lib/format"
import { addDays, availability, optionGroups, optionPrice, productPrice } from "@/lib/order/pricing"
import { stockText } from "@/lib/order/text"
import { useNow } from "@/lib/order/use-now"
import type { CatalogProduct } from "@/lib/rpc-types"
import {
  MAX_EVENT_DAYS_AHEAD,
  MAX_QTY,
  MESSAGES,
  type OrderLineValues,
  type OrderValues,
} from "@/lib/schemas/order"
import { cn } from "@/lib/utils"

export type ProductSelection = {
  line: OrderLineValues
  wedding: OrderValues["wedding"] | null
  reference: File | null
}

export function ProductSheet({
  open,
  product,
  editing,
  today,
  wedding,
  reference,
  onClose,
  onSave,
}: {
  open: boolean
  product: CatalogProduct
  editing: OrderLineValues | null // the cart line being changed, or null to add one
  today: string
  wedding: OrderValues["wedding"]
  reference: File | null
  onClose: () => void
  onSave: (selection: ProductSelection) => void
}) {
  const [optionIds, setOptionIds] = useState<string[]>(editing?.option_ids ?? [])
  const [qty, setQty] = useState(editing?.qty ?? 1)
  const [event, setEvent] = useState(wedding)
  const [photo, setPhoto] = useState(reference)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const groups = optionGroups(product)
  const now = useNow()
  const price = productPrice(product, optionIds, now)
  const unit = price && price.price
  const stock = availability(product, qty)
  const description = clientText(product.description)
  const firstDay = addDays(today, 1)
  const lastDay = addDays(today, MAX_EVENT_DAYS_AHEAD)

  // An error goes away as soon as its field is changed.
  function clearError(key: string) {
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => name !== key))
    )
  }

  function choose(groupIds: string[], id: string, checked: boolean) {
    setOptionIds((ids) => [...ids.filter((x) => !groupIds.includes(x)), ...(checked ? [id] : [])])
  }

  function save() {
    const found: Record<string, string> = {}
    for (const [name, options] of groups) {
      // A single option is an extra the customer may skip; several are a choice to make.
      if (options.length > 1 && !options.some((o) => optionIds.includes(o.id))) {
        found[name] = `اختاري ${name}.`
      }
    }
    if (product.is_wedding) {
      if (!event.event_date) found.event_date = "اختاري تاريخ المناسبة."
      else if (event.event_date < firstDay || event.event_date > lastDay) {
        found.event_date = "اختاري تاريخاً بعد اليوم، وخلال سنتين على الأكثر."
      }
      if (!/^([1-9]\d{0,4}|100000)?$/.test(event.guest_count.trim())) {
        found.guest_count = MESSAGES.guestCount
      }
    }
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      const target = document.getElementById(`sheet-field-${first}`)
      target?.scrollIntoView({ block: "center" })
      target?.focus({ preventScroll: true })
      return
    }
    onSave({
      line: { product_id: product.id, qty, option_ids: optionIds },
      wedding: product.is_wedding ? event : null,
      reference: photo,
    })
  }

  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      title={product.name}
      footer={
        <div className="flex flex-col gap-3">
          {Object.keys(errors).length > 0 && (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
              <CircleAlert aria-hidden className="size-4 shrink-0" />
              {Object.values(errors)[0]}
            </p>
          )}
          <div className="flex items-center gap-3">
            <QtyStepper
              label={product.name}
              value={qty}
              max={product.backorder ? MAX_QTY : Math.max(product.stock_qty ?? MAX_QTY, 1)}
              onChange={setQty}
              className="w-36"
            />
            <Button type="button" className={`${primaryButton} flex-1`} onClick={save}>
              {editing ? "حفظ التعديلات" : "إضافة إلى الطلبية"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {product.images.length > 0 && (
          <ul
            tabIndex={product.images.length > 1 ? 0 : undefined}
            aria-label={`صور ${product.name}`}
            className="-mx-4 -mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pt-4 focus-visible:-outline-offset-2"
          >
            {product.images.map((image) => (
              <li
                key={image.path}
                className={cn("shrink-0 snap-center", product.images.length > 1 ? "w-4/5" : "w-full")}
              >
                <ProductMedia
                  product={product}
                  image={image}
                  sizes="(min-width: 512px) 480px, 92vw"
                  className="aspect-[4/3] w-full rounded-xl"
                />
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-1">
          <p className="text-xl font-semibold">
            {price === null ? "السعر حسب الطلب" : <Money amount={price.price * qty} />}
            {price !== null && price.price < price.listPrice && (
              <OldPrice amount={price.listPrice * qty} className="ms-2 text-base" />
            )}
          </p>
          {unit !== null && qty > 1 && (
            <p className="text-sm text-muted-foreground">
              سعر القطعة: <Money amount={unit} />
            </p>
          )}
          {unit === null && (
            <p className="text-sm text-muted-foreground">
              نرسل لكِ عرض السعر بعد الاطلاع على التفاصيل.
            </p>
          )}
          {!product.is_wedding && (
            <p className="text-sm text-muted-foreground">
              {stockText(stock, product.prep_days)}
            </p>
          )}
          {description && <p className="mt-2 whitespace-pre-line">{description}</p>}
        </div>

        {groups.map(([name, options]) => {
          const ids = options.map((o) => o.id)
          const single = options.length === 1
          return (
            <fieldset
              key={name}
              id={`sheet-field-${name}`}
              tabIndex={-1}
              aria-describedby={errors[name] ? `error-${name}` : undefined}
              className="flex flex-col gap-2 outline-none"
            >
              <legend className="mb-2 text-sm font-semibold">
                {name}
                {single && <span className="font-normal text-muted-foreground"> (اختياري)</span>}
              </legend>
              <div className="flex flex-wrap gap-2">
                {options.map((option) => {
                  const checked = optionIds.includes(option.id)
                  return (
                    <label
                      key={option.id}
                      className={chipClass(checked)}
                    >
                      <input
                        type={single ? "checkbox" : "radio"}
                        name={`option-${product.id}-${name}`}
                        className="sr-only"
                        checked={checked}
                        onChange={(e) => {
                          clearError(name)
                          choose(ids, option.id, e.target.checked)
                        }}
                      />
                      {checked && <Check aria-hidden className="size-3.5 shrink-0" />}
                      <span>{option.name}</span>
                      {option.price_delta > 0 && price && (
                        <span className="whitespace-nowrap text-muted-foreground">
                          <bdi dir="ltr">+</bdi> <Money amount={optionPrice(product, option.id, now)} />
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
              <FieldMessage id={`error-${name}`}>{errors[name]}</FieldMessage>
            </fieldset>
          )
        })}

        {product.is_wedding && (
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-lg font-semibold">تفاصيل المناسبة</legend>
            <div className="flex flex-col gap-2">
              <label htmlFor="sheet-field-event_date" className="text-sm font-medium">
                تاريخ المناسبة
              </label>
              <Input
                id="sheet-field-event_date"
                type="date"
                dir="ltr"
                min={firstDay}
                max={lastDay}
                value={event.event_date}
                aria-invalid={!!errors.event_date}
                aria-describedby={errors.event_date ? "error-event_date" : undefined}
                className={`${control} block text-end`}
                onChange={(e) => {
                  clearError("event_date")
                  setEvent({ ...event, event_date: e.target.value })
                }}
              />
              <FieldMessage id="error-event_date">{errors.event_date}</FieldMessage>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="sheet-field-guest_count" className="text-sm font-medium">
                عدد المدعوين <span className="font-normal text-muted-foreground">(اختياري)</span>
              </label>
              <Input
                id="sheet-field-guest_count"
                inputMode="numeric"
                dir="ltr"
                maxLength={6}
                value={event.guest_count}
                aria-invalid={!!errors.guest_count}
                aria-describedby={errors.guest_count ? "error-guest_count" : undefined}
                className={`${control} text-end`}
                onChange={(e) => {
                  clearError("guest_count")
                  setEvent({ ...event, guest_count: toWesternDigits(e.target.value) })
                }}
              />
              <FieldMessage id="error-guest_count">{errors.guest_count}</FieldMessage>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="sheet-field-theme_notes" className="text-sm font-medium">
                الألوان والطابع المطلوب{" "}
                <span className="font-normal text-muted-foreground">(اختياري)</span>
              </label>
              <Textarea
                id="sheet-field-theme_notes"
                maxLength={1000}
                value={event.theme_notes}
                className={textArea}
                onChange={(e) => setEvent({ ...event, theme_notes: e.target.value })}
              />
            </div>
            <FileUpload
              kind="reference"
              label="صورة للفكرة المطلوبة"
              help="إن كانت لديكِ صورة أعجبتكِ، أرفقيها هنا."
              file={photo}
              onChange={setPhoto}
            />
          </fieldset>
        )}
      </div>
    </SheetFrame>
  )
}
