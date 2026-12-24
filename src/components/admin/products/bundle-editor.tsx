"use client"

import { Plus, X } from "lucide-react"
import { useState } from "react"
import { useController, useWatch, type Control } from "react-hook-form"
import type * as z from "zod"

import { CountStepper } from "@/components/admin/forms/count-stepper"
import { SwitchField } from "@/components/admin/forms/fields"
import { ProductPicker } from "@/components/admin/products/product-picker"
import { FieldMessage } from "@/components/field-message"
import { Money } from "@/components/money"
import { focusRing, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { OfferCategory, OfferProduct } from "@/lib/admin/offers/types"
import { parseAmount, parseWholeNumber } from "@/lib/schemas/fields"
import type { productSchema, ProductValues } from "@/lib/schemas/catalog"
import { cn } from "@/lib/utils"

export type BundleChoices = { products: OfferProduct[]; categories: OfferCategory[] }

// «علبة مجمّعة»: what is inside, what it is worth, and what the customer saves.
export function BundleEditor({
  control,
  choices,
}: {
  control: Control<ProductValues, unknown, z.output<typeof productSchema>>
  choices: BundleChoices
}) {
  const [picking, setPicking] = useState(false)
  const {
    field: { value: contents, onChange, ref },
    fieldState,
  } = useController({ control, name: "bundle_items" })
  const [id, isBundle, price] = useWatch({ control, name: ["id", "is_bundle", "base_price"] })

  const items = contents.map((item) => ({
    ...item,
    count: parseWholeNumber(item.qty) ?? 1,
    product: choices.products.find((product) => product.id === item.product_id),
  }))
  const value = items.reduce((sum, item) => sum + (item.product?.base_price ?? 0) * item.count, 0)
  const own = parseAmount(price) ?? 0

  return (
    <>
      <SwitchField
        control={control}
        name="is_bundle"
        label="علبة مجمّعة"
        description="عدة منتجات تُباع معاً بسعر خاص."
      />
      {isBundle ? (
        <div className="flex flex-col gap-3">
          {items.length > 0 ? (
            <ul className="divide-y rounded-xl border">
              {items.map((item) => {
                const name = item.product?.name ?? "منتج لم يعد متاحاً"
                return (
                  <li key={item.product_id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 ps-3 pe-1">
                    <span className="flex min-w-0 flex-1 basis-36 flex-col">
                      <span className="font-medium wrap-anywhere">{name}</span>
                      {item.product ? (
                        <span className="text-sm text-muted-foreground">
                          <Money amount={item.product.base_price} /> للقطعة
                        </span>
                      ) : null}
                    </span>
                    <CountStepper
                      label={`عدد ${name}`}
                      value={item.count}
                      min={1}
                      max={100}
                      className="w-36"
                      onChange={(count) =>
                        onChange(
                          contents.map((entry) =>
                            entry.product_id === item.product_id ? { ...entry, qty: String(count) } : entry
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      aria-label={`إزالة ${name}`}
                      className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent", focusRing)}
                      onClick={() => onChange(contents.filter((entry) => entry.product_id !== item.product_id))}
                    >
                      <X aria-hidden className="size-5" strokeWidth={1.75} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}

          <Button
            ref={ref}
            type="button"
            variant="outline"
            className={cn(outlineButton, "w-full gap-2")}
            onClick={() => setPicking(true)}
          >
            <Plus aria-hidden className="size-5" strokeWidth={1.75} />
            {items.length ? "إضافة منتج إلى العلبة" : "اختيار ما في العلبة"}
          </Button>
          <FieldMessage>{fieldState.error?.message ?? fieldState.error?.root?.message}</FieldMessage>

          {value > 0 ? (
            <div role="status" className="rounded-xl bg-secondary p-3 text-secondary-foreground">
              <p>
                قيمة ما في العلبة: <Money amount={value} className="font-semibold" />
              </p>
              {own <= 0 ? (
                <p className="text-sm">اكتبي سعر العلبة ليظهر التوفير.</p>
              ) : own < value ? (
                <p>
                  توفّر الزبونة <Money amount={value - own} className="font-semibold" />.
                </p>
              ) : (
                <p className="text-sm">سعر العلبة لا يقل عن قيمة ما فيها، فلا يظهر توفير في المتجر.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {picking ? (
        <ProductPicker
          title="ما في العلبة"
          products={choices.products.filter((product) => product.id !== id)}
          categories={choices.categories}
          selected={contents.map((item) => item.product_id)}
          onChange={(ids) =>
            onChange(
              ids.map(
                (product_id) =>
                  contents.find((item) => item.product_id === product_id) ?? { product_id, qty: "1" }
              )
            )
          }
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  )
}
