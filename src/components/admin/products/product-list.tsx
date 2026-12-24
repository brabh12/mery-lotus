"use client"

import { EyeOff, Gem, Gift } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"

import { reorderProducts, setProductActive } from "@/app/admin/products/actions"
import { StateBadge } from "@/components/admin/badge"
import { MoveButtons, ReorderModeButton, useReorder } from "@/components/admin/forms/sortable"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { StockButton } from "@/components/admin/products/stock-button"
import { LotusMark } from "@/components/lotus-mark"
import { Money } from "@/components/money"
import { shownName } from "@/lib/admin/placeholder"
import { countDays } from "@/lib/order/text"
import { productImageUrl } from "@/lib/product-image"

export type ProductRow = {
  id: string
  name: string
  price: number | null // null: quoted on request
  prepDays: number
  active: boolean
  wedding: boolean
  bundle: boolean
  stock: number | null // null: always made to order
  cover: string | null
}

export type ProductGroup = { id: string; name: string; active: boolean; products: ProductRow[] }

export function ProductList({ groups }: { groups: ProductGroup[] }) {
  const [reordering, setReordering] = useState(false)
  const sortable = groups.some((group) => group.products.length > 1)

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground">
          {reordering ? "هذا ترتيب ظهور المنتجات في المتجر." : "المفتاح يُظهر المنتج في المتجر أو يُخفيه."}
        </p>
        {sortable ? <ReorderModeButton active={reordering} onChange={setReordering} /> : null}
      </div>
      {groups.map((group) => (
        <CategoryProducts key={group.id} group={group} reordering={reordering} />
      ))}
    </>
  )
}

function CategoryProducts({ group, reordering }: { group: ProductGroup; reordering: boolean }) {
  const { ordered, move, announcement } = useReorder(group.products, (ids) => reorderProducts({ ids }))

  return (
    <section className="mt-6" aria-labelledby={`category-${group.id}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 id={`category-${group.id}`} className="text-lg font-semibold">{group.name}</h2>
        {group.active ? null : <StateBadge icon={EyeOff}>الفئة متوقفة</StateBadge>}
      </div>
      <p role="status" className="sr-only">{announcement}</p>
      <ul className="divide-y rounded-2xl border bg-card">
        {ordered.map((product, index) => (
          <li key={product.id} className="flex flex-wrap items-center gap-x-2 pe-3">
            <Link
              href={`/admin/products/${product.id}`}
              className="flex min-w-0 flex-1 items-start gap-3 rounded-xl p-3 transition-colors hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
            >
              <span className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                {product.cover ? (
                  <Image src={productImageUrl(product.cover)} alt="" fill sizes="56px" className="object-cover" />
                ) : (
                  <LotusMark className="absolute inset-0 m-auto size-9" />
                )}
              </span>
              <span className="flex min-w-0 flex-col items-start gap-1">
                <span className="font-medium wrap-anywhere">{shownName(product.name)}</span>
                <span className="text-sm text-muted-foreground">
                  {product.price === null ? "السعر حسب الطلب" : <Money amount={product.price} />}
                  <span aria-hidden> · </span>
                  <span className="whitespace-nowrap">{countDays(product.prepDays)}</span>
                </span>
                {!product.active || product.wedding || product.bundle ? (
                  <span className="flex flex-wrap gap-1.5">
                    {product.active ? null : <StateBadge icon={EyeOff}>مخفي</StateBadge>}
                    {product.bundle ? <StateBadge icon={Gift}>علبة مجمّعة</StateBadge> : null}
                    {product.wedding ? <StateBadge icon={Gem} tone="accent">للأعراس</StateBadge> : null}
                  </span>
                ) : null}
              </span>
            </Link>
            {reordering ? (
              <MoveButtons
                name={shownName(product.name)}
                index={index}
                count={ordered.length}
                onMove={(step) => move(index, step, shownName(product.name))}
              />
            ) : (
              <ActiveToggle
                checked={product.active}
                label={`إظهار ${shownName(product.name)} في المتجر`}
                action={(active) => setProductActive({ id: product.id, active })}
                success={(active) => (active ? "أصبح المنتج ظاهراً" : "أُخفي المنتج")}
              />
            )}
            {!reordering && product.stock !== null ? (
              // Under the name, past the photo (12px + 56px + 12px, less the button's own padding).
              <span className="-mt-2 basis-full ps-18 pb-1">
                <StockButton id={product.id} name={shownName(product.name)} stock={product.stock} />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
