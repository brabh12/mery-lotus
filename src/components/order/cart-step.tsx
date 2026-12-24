"use client"

import { CalendarHeart, CircleAlert, Pencil, Trash2 } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { LotusMark } from "@/components/lotus-mark"
import { Money } from "@/components/money"
import { OldPrice } from "@/components/order/old-price"
import { ProductMedia } from "@/components/order/product-media"
import { QtyStepper } from "@/components/order/qty-stepper"
import { focusRing, primaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { needsSheet, type Cart, type CartLine } from "@/lib/order/pricing"
import { countPieces, dayText, ofPieces, stockText } from "@/lib/order/text"
import { MAX_QTY, type OrderValues } from "@/lib/schemas/order"

export function OptionsText({ line }: { line: CartLine }) {
  if (line.options.length === 0) return null
  return (
    <p className="text-sm text-muted-foreground">
      {line.options.map((o) => `${o.group_name}: ${o.name}`).join("، ")}
    </p>
  )
}

export function DiscountRow({ code, amount }: { code: string; amount: number }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">
        خصم الكود <bdi dir="ltr">{code}</bdi>
      </dt>
      <dd>
        <span aria-hidden>−</span>
        <Money amount={amount} />
      </dd>
    </div>
  )
}

export function EmptyCart() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-8 text-center">
      <LotusMark className="size-20" />
      <p className="text-lg font-semibold">سلتكِ فارغة</p>
      <p className="text-muted-foreground">شموع وعطور وهدايا تُصنع يدوياً، بانتظار اختياركِ.</p>
      <Button asChild className={`${primaryButton} mt-2 w-full max-w-xs`}>
        <Link href="/shop">تصفّح المنتجات</Link>
      </Button>
    </div>
  )
}

function LineState({ line }: { line: CartLine }) {
  if (line.stock === "sold_out") {
    return (
      <p className="flex items-start gap-1.5 text-sm text-destructive">
        <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
        {line.left
          ? `المتوفر الآن: ${countPieces(line.left)}. أنقصي الكمية.`
          : "نفدت هذه القطعة. احذفيها لمتابعة طلبيتكِ."}
      </p>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      {line.product.is_wedding && line.stock !== "ready"
        ? "يُحضَّر حسب موعد المناسبة"
        : stockText(line.stock, line.product.prep_days)}
    </p>
  )
}

export function CartLines({
  cart,
  wedding,
  onQty,
  onRemove,
  onEdit,
}: {
  cart: Cart
  wedding: OrderValues["wedding"]
  onQty: (key: string, qty: number) => void
  onRemove: (key: string) => void
  onEdit: (productId: string, key: string) => void
}) {
  return (
    <ul aria-label="منتجات السلة" className="flex flex-col divide-y rounded-xl border bg-card px-4">
      {cart.lines.map((line) => {
        const { product } = line
        const edit = () => onEdit(product.id, line.key)
        return (
          <li key={line.key} className="flex flex-col gap-3 py-4">
            <div className="flex gap-3">
              {/* The name beside it is the same link, so this one is skipped by keyboards. */}
              <Link href={`/product/${product.code}`} tabIndex={-1} aria-hidden className="shrink-0">
                <ProductMedia
                  product={product}
                  image={product.images[0]}
                  sizes="80px"
                  decorative
                  className="h-25 w-20 rounded-lg"
                />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Link
                  href={`/product/${product.code}`}
                  className={`-my-2.5 self-start rounded-sm py-2.5 leading-snug font-semibold break-words hover:text-primary ${focusRing}`}
                >
                  {product.name}
                </Link>
                <OptionsText line={line} />
                {line.unitPrice === null ? (
                  <p className="text-sm font-medium">السعر حسب الطلب</p>
                ) : (
                  <p className="text-sm">
                    <Money amount={line.unitPrice} className="font-medium" />
                    {line.listPrice !== null && (
                      <OldPrice amount={line.listPrice} className="ms-2" />
                    )}
                  </p>
                )}
                {line.promotionName && (
                  <p className="text-sm break-words text-accent-foreground">{line.promotionName}</p>
                )}
                <LineState line={line} />
              </div>
            </div>

            {product.is_wedding && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-muted py-1 ps-3 pe-1 text-sm">
                <p className="flex items-center gap-2">
                  <CalendarHeart aria-hidden className="size-5 shrink-0 text-primary" />
                  {wedding.event_date
                    ? `المناسبة: ${dayText(wedding.event_date)}`
                    : "لم تحدّدي تاريخ المناسبة بعد."}
                </p>
                {!wedding.event_date && (
                  <button type="button" aria-haspopup="dialog" className={textButton} onClick={edit}>
                    تحديد التاريخ
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <QtyStepper
                label={product.name}
                value={line.qty}
                max={product.backorder || line.left === null ? MAX_QTY : Math.max(line.left, 1)}
                onChange={(qty) => onQty(line.key, qty)}
                className="w-36"
              />
              <div className="flex items-center">
                {needsSheet(product) && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`تعديل ${product.name}`}
                    className={textButton}
                    onClick={edit}
                  >
                    <Pencil aria-hidden className="size-4" />
                    تعديل
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`حذف ${product.name}`}
                  className={`flex size-11 items-center justify-center rounded-lg text-destructive hover:bg-destructive-soft ${focusRing}`}
                  onClick={() => onRemove(line.key)}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              </div>
            </div>
            {line.total !== null && line.qty > 1 && (
              <p className="flex justify-between gap-3 text-sm">
                <span className="text-muted-foreground">مجموع {ofPieces(line.qty)}</span>
                <Money amount={line.total} className="font-semibold" />
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function CartTotals({
  cart,
  code,
  discount,
  children,
}: {
  cart: Cart
  code: string
  discount: number
  children?: ReactNode // the coupon entry
}) {
  return (
    <div className="flex flex-col gap-3">
      {children}
      {cart.hasPriced && (
        <div className="rounded-xl border bg-card p-4">
          <dl className="flex flex-col gap-1">
            {discount > 0 && (
              <>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">المنتجات</dt>
                  <dd>
                    <Money amount={cart.subtotal} />
                  </dd>
                </div>
                <DiscountRow code={code} amount={discount} />
              </>
            )}
            <div className="flex items-baseline justify-between gap-3 text-xl font-semibold">
              <dt>{cart.hasQuote ? "المجموع الأولي" : "المجموع"}</dt>
              <dd>
                <Money amount={cart.subtotal - discount} />
              </dd>
            </div>
          </dl>
          <p className="mt-1 text-sm text-muted-foreground">
            {cart.hasQuote && "لا يشمل المنتجات حسب الطلب. "}
            يُضاف سعر التوصيل بعد اختيار الولاية.
          </p>
        </div>
      )}
      {cart.hasReady && cart.hasMade && (
        <p className="text-sm text-muted-foreground">
          تُرسل طلبيتكِ كاملة عند جاهزية كل القطع.
        </p>
      )}
    </div>
  )
}
