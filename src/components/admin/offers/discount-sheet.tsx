"use client"

import { Plus, Trash2, TriangleAlert, X } from "lucide-react"
import { useState } from "react"

import { deletePromotion, savePromotion } from "@/app/admin/offers/actions"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { NumberField, SelectField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { AnnounceSwitch, announcedToast } from "@/components/admin/offers/announce-switch"
import { WindowFields, windowDefaults } from "@/components/admin/offers/window-fields"
import { ProductPicker } from "@/components/admin/products/product-picker"
import { FieldMessage } from "@/components/field-message"
import { Money } from "@/components/money"
import { focusRing, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { discountMessage } from "@/lib/admin/offers/messages"
import { discountedPrice, reductionPercent, type Discount } from "@/lib/admin/offers/price"
import type { OfferProduct, OfferTargets, Promotion } from "@/lib/admin/offers/types"
import { lastDay } from "@/lib/schemas/offer-window"
import { HIGH_PERCENT, parseOfferValue, promotionSchema } from "@/lib/schemas/offers"
import { cn } from "@/lib/utils"

const PREVIEW_ROWS = 6

export function DiscountSheet({
  promotion,
  running,
  targets,
  onClose,
}: {
  promotion: Promotion | null
  running: Promotion[] // the other discounts customers get now
  targets: OfferTargets
  onClose: () => void
}) {
  const [newId] = useState(() => crypto.randomUUID())
  const [picking, setPicking] = useState(false)

  const { form, onSubmit, pending } = useSchemaForm(promotionSchema, {
    defaults: {
      id: promotion?.id ?? newId,
      is_new: promotion === null,
      name: promotion?.name ?? "",
      kind: promotion?.kind ?? "percent",
      value: promotion ? String(promotion.value) : "",
      scope: promotion?.scope ?? "products",
      category_id: promotion?.category_id ?? "",
      product_ids: promotion?.product_ids ?? [],
      ...windowDefaults(promotion ?? undefined),
      announce: false,
      announce_message: null,
    },
    action: (values) => savePromotion({ ...values, announce_message: values.announce_message ?? suggestion }),
    success: ({ announced, stopped }) => announcedToast(promotion ? "حُفظ التخفيض" : "أُضيف التخفيض", announced, stopped),
    onSuccess: onClose,
  })
  const { control, setValue, formState } = form
  const values = form.watch()
  const isPercent = values.kind === "percent"
  const value = parseOfferValue(isPercent, values.value)
  const discount: Discount | null = value === null ? null : { kind: values.kind, value }

  // Custom orders have no price to reduce; a bundle is reduced only when chosen by name.
  const selectable = targets.products.filter((product) => !product.is_custom_quote)
  const covered =
    values.scope === "products"
      ? selectable.filter((product) => values.product_ids.includes(product.id))
      : selectable.filter((product) => product.category_id === values.category_id && !product.is_bundle)
  const suggestion = discountMessage(
    { ...values, value: value ?? 0, category_id: values.category_id || null },
    lastDay(values),
    targets
  )

  const set = <K extends "kind" | "scope" | "product_ids">(name: K, next: (typeof values)[K]) =>
    setValue(name, next as never, { shouldDirty: true, shouldValidate: formState.isSubmitted })

  return (
    <FormSheet
      onClose={onClose}
      title={promotion ? "تعديل التخفيض" : "تخفيض جديد"}
      submitLabel={promotion ? "حفظ التعديلات" : "بدء التخفيض"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        promotion ? (
          <ConfirmButton
            title={`حذف «${promotion.name}»؟`}
            description="تعود الأسعار الأصلية فوراً. الطلبيات السابقة تحتفظ بسعرها."
            action={() => deletePromotion({ id: promotion.id })}
            success="حُذف التخفيض"
            onSuccess={onClose}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف التخفيض
          </ConfirmButton>
        ) : null
      }
    >
      <TextField
        control={control}
        name="name"
        label="اسم العرض"
        placeholder="مثال: تخفيضات نهاية السنة"
        description="تراه الزبونات."
        maxLength={60}
        autoComplete="off"
      />

      <ChoiceChips
        name="discount-scope"
        legend="على ماذا؟"
        options={[
          { value: "products", label: "منتجات مختارة" },
          { value: "category", label: "فئة كاملة" },
        ]}
        value={values.scope}
        onChange={(scope) => {
          set("scope", scope)
          if (scope === "category" && !isPercent) {
            set("kind", "percent")
            setValue("value", "")
          }
        }}
      />

      {values.scope === "category" ? (
        <SelectField
          control={control}
          name="category_id"
          label="الفئة"
          placeholder="اختاري الفئة"
          description="لا يشمل العلب والمنتجات التي سعرها حسب الطلب."
          options={targets.categories.map((category) => ({
            value: category.id,
            label: category.is_active ? category.name : `${category.name} (متوقفة)`,
          }))}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            className={cn(outlineButton, "w-full gap-2")}
            onClick={() => setPicking(true)}
          >
            <Plus aria-hidden className="size-5" strokeWidth={1.75} />
            {covered.length ? "تغيير المنتجات" : "اختيار المنتجات"}
          </Button>
          <FieldMessage>{formState.errors.product_ids?.message}</FieldMessage>
        </div>
      )}

      {values.scope === "products" ? (
        <ChoiceChips
          name="discount-kind"
          legend="نوع التخفيض"
          options={[
            { value: "percent", label: "نسبة مئوية" },
            { value: "fixed_price", label: "سعر جديد" },
          ]}
          value={values.kind}
          onChange={(kind) => {
            set("kind", kind)
            setValue("value", "") // 20% must never become 20 dinars
          }}
        />
      ) : null}

      <NumberField
        control={control}
        name="value"
        label={isPercent ? "نسبة التخفيض" : "السعر بعد التخفيض"}
        suffix={isPercent ? "%" : "دج"}
        description={isPercent ? undefined : "زيادة الخيارات تُضاف إلى هذا السعر."}
      />

      <PricePreview
        products={covered}
        discount={discount}
        others={running.filter((entry) => entry.id !== promotion?.id)}
        onRemove={
          values.scope === "products"
            ? (id) => set("product_ids", values.product_ids.filter((entry) => entry !== id))
            : undefined
        }
      />

      <WindowFields form={form} />
      {promotion ? null : <AnnounceSwitch form={form} suggestion={suggestion} />}

      {picking ? (
        <ProductPicker
          title="منتجات التخفيض"
          products={selectable}
          categories={targets.categories}
          selected={values.product_ids}
          onChange={(ids) => set("product_ids", ids)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </FormSheet>
  )
}

// Every price before and after, so a mistake is seen before customers see it.
function PricePreview({
  products,
  discount,
  others,
  onRemove,
}: {
  products: OfferProduct[]
  discount: Discount | null
  others: Promotion[]
  onRemove?: (id: string) => void
}) {
  const [all, setAll] = useState(false)
  if (products.length === 0) return null

  const rows = products.map((product) => {
    const after = discount ? discountedPrice(product.base_price, discount) : product.base_price
    const other = others.some(
      (entry) =>
        (entry.scope === "category"
          ? entry.category_id === product.category_id && !product.is_bundle
          : entry.product_ids.includes(product.id)) && discountedPrice(product.base_price, entry) < after
    )
    return { product, after, other, percent: reductionPercent(product.base_price, after) }
  })
  const highest = Math.max(...rows.map((row) => row.percent))
  const shown = all ? rows : rows.slice(0, PREVIEW_ROWS)

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">السعر بعد التخفيض</p>
      {highest > HIGH_PERCENT ? (
        <p role="status" className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
          <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
          <span>
            التخفيض يصل إلى <bdi dir="ltr">{highest}%</bdi>. تأكدي أنه يغطي تكلفة المواد ووقتكِ.
          </span>
        </p>
      ) : null}
      <ul className="divide-y rounded-xl border bg-card">
        {shown.map(({ product, after, other }) => (
          <li key={product.id} className="flex min-h-14 items-center gap-2 py-2 ps-3 pe-1">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium wrap-anywhere">{product.name}</span>
              <span className="flex flex-wrap items-baseline gap-x-2">
                {discount && after < product.base_price ? (
                  <>
                    <span className="font-semibold">
                      <span className="sr-only">بعد التخفيض </span>
                      <Money amount={after} />
                    </span>
                    <s className="text-sm text-muted-foreground">
                      <span className="sr-only">قبله </span>
                      <Money amount={product.base_price} />
                    </s>
                  </>
                ) : (
                  <Money amount={product.base_price} className="text-muted-foreground" />
                )}
              </span>
              {discount && after >= product.base_price ? (
                <span className="text-sm text-destructive">السعر الجديد ليس أقل من سعره الحالي.</span>
              ) : null}
              {other ? (
                <span className="text-sm text-muted-foreground">
                  عليه تخفيض سارٍ بسعر أقل، وهو الذي يبقى مطبقاً.
                </span>
              ) : null}
            </span>
            {onRemove ? (
              <button
                type="button"
                aria-label={`إزالة ${product.name}`}
                className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent", focusRing)}
                onClick={() => onRemove(product.id)}
              >
                <X aria-hidden className="size-5" strokeWidth={1.75} />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW_ROWS && !all ? (
        <Button type="button" variant="outline" className={outlineButton} onClick={() => setAll(true)}>
          عرض كل المنتجات (<bdi dir="ltr">{rows.length}</bdi>)
        </Button>
      ) : null}
    </div>
  )
}
