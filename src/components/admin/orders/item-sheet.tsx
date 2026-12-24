"use client"

// The items editor, shared by the order page and the new-order form: pick a product (or write a
// line that is not in the catalog), choose options, quantity and unit price.
import { ArrowRight, Check, ChevronLeft, PenLine, Trash2 } from "lucide-react"
import { useState } from "react"

import { SubmitButton } from "@/components/admin/forms/buttons"
import { FieldMessage } from "@/components/field-message"
import { AmountInput, SelectInput, TextInput } from "@/components/admin/forms/controls"
import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { QtyStepper } from "@/components/order/qty-stepper"
import { SearchInput } from "@/components/admin/search-input"
import { SheetFrame } from "@/components/order/sheet-frame"
import { textButton } from "@/components/order/ui"
import { searchKey } from "@/lib/order/text"
import { catalogPrice, type DraftLine } from "@/lib/orders/lines"
import type { CatalogChoices, ProductChoice } from "@/lib/orders/types"
import { FIELD_MESSAGES } from "@/lib/schemas/fields"
import { cn } from "@/lib/utils"

type Props = {
  catalog: CatalogChoices
  line: DraftLine | null // null: a new line
  stored: boolean // the line is already saved on the order
  pending?: boolean
  onSave: (line: DraftLine) => void
  onRemove?: () => void
}

export function ItemSheet({
  open,
  onClose,
  ...props
}: Props & { open: boolean; onClose: () => void }) {
  return (
    <SheetFrame open={open} onClose={onClose} title={props.line ? "تعديل المنتج" : "إضافة منتج"} full>
      {/* Mounted on opening, so it starts from the line it edits. */}
      <ItemForm {...props} />
    </SheetFrame>
  )
}

const FREE = "free" // a line that is not in the catalog

function ItemForm({ catalog, line, stored, pending = false, onSave, onRemove }: Props) {
  const [newId] = useState(() => crypto.randomUUID())
  const [choice, setChoice] = useState<string | null>(line ? (line.product_id ?? FREE) : null)
  const [name, setName] = useState(line?.name ?? "")
  const [category, setCategory] = useState(line?.category_id ?? "")
  const [qty, setQty] = useState(line?.qty ?? 1)
  // null until the options are touched: a stored line then keeps its snapshot.
  const [picked, setPicked] = useState<string[] | null>(line?.option_ids ?? null)
  // undefined: the owner has not typed a price (a new line follows the catalog).
  const [typed, setTyped] = useState<number | null | undefined>(
    line ? (line.unpriced ? null : (line.unit_price ?? undefined)) : undefined
  )
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({})

  const product = catalog.products.find((p) => p.id === choice) ?? null
  const free = choice === FREE || (!!line && !product) // free line or deleted product

  if (choice === null) {
    return (
      <ProductChooser
        catalog={catalog}
        onChoose={(id) => {
          setChoice(id)
          setPicked(null)
          setTyped(undefined)
          setErrors({})
        }}
      />
    )
  }

  // Options of a stored line that has not been touched: show the ones saved with it.
  const saved = line?.saved_option_ids ?? []
  const isSelected = (option: ProductChoice["options"][number]) =>
    (picked ?? saved).includes(option.id)

  const effective = picked ?? product?.options.filter(isSelected).map((o) => o.id) ?? []
  const listPrice = product && !product.is_custom_quote ? catalogPrice(product, effective) : null
  const undiscounted = product && listPrice !== null ? catalogPrice({ ...product, promotion: null }, effective) : null
  const promotion = undiscounted !== listPrice ? (product?.promotion ?? null) : null
  const shownPrice = typed === undefined ? listPrice : typed

  const groups = new Map<string, ProductChoice["options"]>()
  for (const option of product?.options ?? []) {
    // Switched-off options are offered only when this line already has them.
    if (!option.is_active && !isSelected(option)) continue
    groups.set(option.group_name, [...(groups.get(option.group_name) ?? []), option])
  }

  function toggle(group: ProductChoice["options"], id: string) {
    const ids = group.map((o) => o.id)
    const kept = effective.filter((x) => !ids.includes(x))
    setPicked(effective.includes(id) ? kept : [...kept, id])
  }

  function save() {
    const found: typeof errors = {}
    if (free && !name.trim()) found.name = "اكتبي اسم المنتج."
    // A product line may leave the price to the catalog; a custom order may leave it for later.
    const priceNeeded = free || (stored && !product?.is_custom_quote)
    if (priceNeeded && shownPrice === null) found.price = "اكتبي سعر القطعة."
    if (Number.isNaN(shownPrice)) found.price = FIELD_MESSAGES.amount
    setErrors(found)
    if (found.name || found.price) return

    const quoted = !!product?.is_custom_quote
    const unitPrice = stored
      ? (shownPrice ?? 0)
      : typed === undefined || typed === null
        ? free
          ? shownPrice
          : null // the database applies the catalog price
        : typed
    const display = unitPrice ?? listPrice ?? 0
    const optionsText = picked
      ? (product?.options.filter((o) => picked.includes(o.id)).map((o) => o.name).join("، ") ?? "")
      : (line?.options_text ?? "")

    onSave({
      id: line?.id ?? newId,
      product_id: free ? (line?.product_id ?? null) : choice,
      name: free ? name.trim() : (product?.name ?? line?.name ?? ""),
      category_id: free ? category || null : (product?.category_id ?? null),
      option_ids: free ? (stored ? null : []) : stored ? picked : effective,
      qty,
      unit_price: unitPrice,
      options_text: optionsText,
      saved_option_ids: saved,
      display_price: display,
      // The database writes these; until it does, a new line shows the discount it will get.
      ...(stored
        ? { list_price: null, promotion_name: null }
        : {
            list_price: typed === undefined && promotion ? undiscounted : null,
            promotion_name: typed === undefined && promotion ? promotion.name : null,
          }),
      stock_taken: 0,
      unpriced: quoted && display === 0,
      is_wedding: product?.is_wedding ?? line?.is_wedding ?? false,
    })
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation() // never the form that opened the sheet
        save()
      }}
    >
      {!line && (
        <button
          type="button"
          className={cn(textButton, "-ms-2 -mb-3 self-start")}
          onClick={() => setChoice(null)}
        >
          <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
          اختيار منتج آخر
        </button>
      )}

      {free ? (
        <>
          <TextInput
            id="item-name"
            label="اسم المنتج"
            maxLength={200}
            value={name}
            onChange={setName}
            error={errors.name}
          />
          <SelectInput
            id="item-category"
            label="الفئة"
            optional
            value={category}
            onChange={setCategory}
            hint="تُحتسب المداخيل ضمن هذه الفئة في صفحة المالية."
            options={[
              { value: "", label: "دون فئة" },
              ...catalog.categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </>
      ) : (
        <h3 className="text-lg font-semibold">{product?.name}</h3>
      )}

      {[...groups].map(([group, options]) => (
        <fieldset key={group} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{group}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((option) => {
              const checked = isSelected(option)
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggle(options, option.id)}
                  className={chipClass(checked)}
                >
                  {checked && <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />}
                  {option.name}
                  {option.price_delta > 0 && !product?.is_custom_quote && (
                    <span className="whitespace-nowrap text-muted-foreground">
                      <bdi dir="ltr">+</bdi> <Money amount={option.price_delta} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
      {/* Saved options that left the catalog cannot be shown as chips. */}
      {stored && !picked && line?.options_text && saved.length > effective.length && (
        <p className="-mt-3 text-sm text-muted-foreground">
          الخيارات المحفوظة: {line.options_text}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium" aria-hidden="true">
          الكمية
        </span>
        <QtyStepper label={name || product?.name || "المنتج"} value={qty} onChange={setQty} className="w-40" />
      </div>

      <AmountInput
        id="item-price"
        label="سعر القطعة"
        optional={!!product && (!stored || product.is_custom_quote)}
        value={shownPrice}
        onChange={setTyped}
        error={errors.price}
        hint={
          product?.is_custom_quote ? (
            "منتج حسب الطلب: اتركي السعر فارغاً إلى أن تحدديه."
          ) : listPrice !== null && shownPrice !== listPrice ? (
            <span className="flex flex-wrap items-center gap-x-1">
              <span>
                السعر في المتجر: <Money amount={listPrice} />
              </span>
              <button type="button" className={textButton} onClick={() => setTyped(listPrice)}>
                استعماله
              </button>
            </span>
          ) : promotion && listPrice !== null ? (
            `هذا السعر ضمن تخفيض «${promotion.name}».`
          ) : undefined
        }
      />

      {(errors.name || errors.price) && (
        <div role="alert" className="sr-only">
          {errors.name} {errors.price}
        </div>
      )}
      {shownPrice !== null && !Number.isNaN(shownPrice) && (
        <p className="flex items-baseline justify-between border-t pt-3">
          <span className="text-muted-foreground">مجموع السطر</span>
          <Money amount={shownPrice * qty} className="text-xl font-semibold" />
        </p>
      )}

      <SubmitButton pending={pending} className="w-full">{line ? "حفظ التعديلات" : "إضافة المنتج"}</SubmitButton>

      {onRemove && (
        <button
          type="button"
          disabled={pending}
          onClick={onRemove}
          className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-lg font-medium text-destructive hover:bg-destructive-soft disabled:opacity-50"
        >
          <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
          حذف المنتج من الطلبية
        </button>
      )}
    </form>
  )
}

function ProductChooser({
  catalog,
  onChoose,
}: {
  catalog: CatalogChoices
  onChoose: (id: string) => void
}) {
  const [query, setQuery] = useState("")
  const key = searchKey(query)
  const matches = catalog.products.filter((p) => !key || searchKey(p.name).includes(key))
  const groups = catalog.categories
    .map((category) => ({
      ...category,
      products: matches.filter((p) => p.category_id === category.id),
    }))
    .filter((group) => group.products.length > 0)

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        aria-label="البحث في المنتجات"
        placeholder="ابحثي عن منتج"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <button
        type="button"
        onClick={() => onChoose(FREE)}
        className="flex min-h-14 items-center gap-3 rounded-xl border border-input px-4 py-2 text-start hover:bg-accent"
      >
        <PenLine aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
        <span className="flex-1 font-medium">منتج خارج القائمة</span>
        <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
      </button>

      {groups.length === 0 && (
        <FieldMessage>
          {catalog.products.length === 0 ? "لا توجد منتجات في القائمة." : "لا توجد نتيجة مطابقة."}
        </FieldMessage>
      )}
      {groups.map((group) => (
        <section key={group.id} aria-label={group.name}>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">{group.name}</h3>
          <ul className="divide-y">
            {group.products.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onChoose(product.id)}
                  className="flex min-h-14 w-full items-center gap-3 py-2 text-start hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-anywhere">{product.name}</span>
                    {!product.is_active && (
                      <span className="block text-sm text-muted-foreground">
                        متوقف في نموذج الطلب
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {product.is_custom_quote ? "حسب الطلب" : <Money amount={product.base_price} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
