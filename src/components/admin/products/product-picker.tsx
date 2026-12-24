"use client"

// Choosing several products: search, then tick. Used by the discount form and the bundle editor.
import { useState } from "react"

import { CheckRow } from "@/components/admin/forms/choices"
import { SearchInput } from "@/components/admin/search-input"
import { Money } from "@/components/money"
import { SheetFrame } from "@/components/order/sheet-frame"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countProducts } from "@/lib/admin/count"
import type { OfferCategory, OfferProduct } from "@/lib/admin/offers/types"
import { searchKey } from "@/lib/order/text"
import { cn } from "@/lib/utils"

export function ProductPicker({
  title,
  products,
  categories,
  selected,
  onChange,
  onClose,
}: {
  title: string
  products: OfferProduct[]
  categories: OfferCategory[]
  selected: string[]
  onChange: (ids: string[]) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState("")
  const key = searchKey(query)
  const shown = products.filter((product) => searchKey(product.name).includes(key))

  return (
    <SheetFrame
      open
      onClose={onClose}
      title={title}
      full
      footer={
        <Button type="button" className={cn(primaryButton, "w-full")} onClick={onClose}>
          {selected.length ? `تم: ${countProducts(selected.length)}` : "تم"}
        </Button>
      }
    >
      <SearchInput
        aria-label="البحث باسم المنتج"
        placeholder="اسم المنتج"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mb-4"
      />
      {shown.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">
          {products.length ? "لا منتج بهذا الاسم." : "لا منتجات يمكن اختيارها بعد."}
        </p>
      ) : null}
      {categories.map((category) => {
        const own = shown.filter((product) => product.category_id === category.id)
        if (own.length === 0) return null
        return (
          <fieldset key={category.id} className="mb-6">
            <legend className="mb-2 font-semibold">{category.name}</legend>
            <div className="flex flex-col gap-2">
              {own.map((product) => (
                <CheckRow
                  key={product.id}
                  checked={selected.includes(product.id)}
                  onChange={(checked) =>
                    onChange(
                      checked ? [...selected, product.id] : selected.filter((id) => id !== product.id)
                    )
                  }
                >
                  <span className="flex flex-col py-2">
                    <span className="font-medium wrap-anywhere">{product.name}</span>
                    <span className="text-sm text-muted-foreground">
                      <Money amount={product.base_price} />
                      {product.is_active ? "" : "، مخفي"}
                    </span>
                  </span>
                </CheckRow>
              ))}
            </div>
          </fieldset>
        )
      })}
    </SheetFrame>
  )
}
