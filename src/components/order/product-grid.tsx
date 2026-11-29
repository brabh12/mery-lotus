"use client"

import { Check, Plus } from "lucide-react"

import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { ProductMedia } from "@/components/order/product-media"
import { QtyStepper } from "@/components/order/qty-stepper"
import { outlineButton, secondaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { optionGroups, type Cart } from "@/lib/order/pricing"
import { countDays, countPieces } from "@/lib/order/text"
import type { CatalogProduct, PublicCatalog } from "@/lib/rpc-types"

// Options or wedding details must be chosen in the sheet; everything else adds directly.
export function needsSheet(product: CatalogProduct): boolean {
  return product.is_wedding || product.options.length > 0
}

export function PriceLabel({ product }: { product: CatalogProduct }) {
  if (product.is_custom_quote || product.base_price === null) {
    return <span className="text-sm font-medium text-muted-foreground">السعر حسب الطلب</span>
  }
  // A group with several choices is required, so its cheapest choice is part of the price.
  let lowest = product.base_price
  let varies = false
  for (const [, options] of optionGroups(product)) {
    const deltas = options.map((option) => option.price_delta)
    if (options.length > 1) lowest += Math.min(...deltas)
    varies ||= options.length > 1 ? new Set(deltas).size > 1 : deltas[0] > 0
  }
  return (
    <span className="text-sm">
      {varies && <span className="text-muted-foreground">ابتداءً من </span>}
      <Money amount={lowest} className="font-semibold" />
    </span>
  )
}

type GridProps = {
  catalog: PublicCatalog
  cart: Cart
  onOpen: (productId: string) => void
  onQuickAdd: (productId: string) => void
  onQty: (key: string, qty: number) => void
  onRemove: (key: string) => void
}

export function ProductGrid({ catalog, cart, ...actions }: GridProps) {
  const sections = catalog.categories
    .map((category) => ({
      ...category,
      products: catalog.products.filter((product) => product.category_id === category.id),
    }))
    .filter((section) => section.products.length > 0)

  // Photos above the fold load first.
  const eager = new Set(sections.flatMap((s) => s.products).slice(0, 2).map((p) => p.id))

  return (
    <div className="flex flex-col gap-8">
      {sections.length > 1 && (
        <nav aria-label="الأقسام" className="-mx-4 -my-1 md:-mx-6">
          {/* One row that scrolls sideways; the padding keeps focus rings visible. */}
          <ul className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 [scrollbar-width:none] md:px-6 [&::-webkit-scrollbar]:hidden">
            {sections.map((section) => (
              <li key={section.id} className="shrink-0">
                <button
                  type="button"
                  className={chipClass(false, "font-medium whitespace-nowrap")}
                  onClick={() => {
                    const target = document.getElementById(`category-${section.id}`)
                    target?.scrollIntoView({ behavior: "smooth", block: "start" })
                    target?.focus({ preventScroll: true })
                  }}
                >
                  {section.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {sections.map((section) => (
        <section
          key={section.id}
          id={`category-${section.id}`}
          tabIndex={-1}
          aria-labelledby={`heading-${section.id}`}
          className="flex scroll-mt-4 flex-col gap-3 outline-none"
        >
          <div>
            <h2 id={`heading-${section.id}`} className="text-xl font-semibold">
              {section.name}
            </h2>
            {section.description && (
              <p className="text-sm text-muted-foreground">{section.description}</p>
            )}
          </div>
          <ul className="grid grid-cols-2 gap-3">
            {section.products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cart={cart}
                eager={eager.has(product.id)}
                {...actions}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ProductCard({
  product,
  cart,
  eager,
  onOpen,
  onQuickAdd,
  onQty,
  onRemove,
}: Omit<GridProps, "catalog"> & { product: CatalogProduct; eager: boolean }) {
  const lines = cart.lines.filter((line) => line.product.id === product.id)
  const qty = lines.reduce((sum, line) => sum + line.qty, 0)

  return (
    // A product alone in its category lies across both columns, photo beside the text.
    <li className="group/card flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card only:col-span-2">
      <button
        type="button"
        onClick={() => onOpen(product.id)}
        aria-haspopup="dialog"
        className="group flex flex-1 flex-col text-start outline-none group-only/card:flex-row focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <ProductMedia
          product={product}
          image={product.images[0]}
          sizes="(min-width: 512px) 232px, 46vw"
          eager={eager}
          decorative
          className="aspect-[4/5] w-full group-only/card:w-2/5 group-only/card:shrink-0"
        />
        <span className="flex flex-1 flex-col gap-1 p-3 pb-2">
          <span className="font-semibold leading-snug group-hover:text-primary">{product.name}</span>
          <PriceLabel product={product} />
          <span className="text-xs text-muted-foreground">
            {product.is_wedding
              ? "يُحضَّر حسب موعد المناسبة"
              : `مدة التحضير: ${countDays(product.prep_days)}`}
          </span>
        </span>
      </button>
      <div className="p-2 pt-0">
        {needsSheet(product) ? (
          <Button
            type="button"
            variant={qty ? "secondary" : "outline"}
            className={`${qty ? secondaryButton : outlineButton} w-full px-2`}
            aria-haspopup="dialog"
            aria-label={
              qty
                ? `${product.name}: في طلبيتكِ ${countPieces(qty)}، ${
                    product.is_wedding ? "تعديل التفاصيل" : "إضافة اختيار آخر"
                  }`
                : `اختيار ${product.name}`
            }
            onClick={() => onOpen(product.id)}
          >
            {qty ? (
              <>
                <Check aria-hidden />
                {countPieces(qty)}
              </>
            ) : (
              "اختيار"
            )}
          </Button>
        ) : lines[0] ? (
          <QtyStepper
            label={product.name}
            value={lines[0].qty}
            onChange={(next) => onQty(lines[0].key, next)}
            onRemove={() => onRemove(lines[0].key)}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            className={`${outlineButton} w-full`}
            aria-label={`إضافة ${product.name}`}
            onClick={() => onQuickAdd(product.id)}
          >
            <Plus aria-hidden />
            إضافة
          </Button>
        )}
      </div>
    </li>
  )
}
