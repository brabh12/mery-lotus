"use client"

import { Check, Clock, MessageCircle, PackageCheck, PackageX } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { chipClass } from "@/components/chip"
import { FieldMessage } from "@/components/field-message"
import { Money } from "@/components/money"
import { QtyStepper } from "@/components/order/qty-stepper"
import { primaryButton, secondaryButton } from "@/components/order/ui"
import { Price } from "@/components/store/price"
import { Button } from "@/components/ui/button"
import { addToCart, piecesInCart } from "@/lib/cart/store"
import { availability, isPromotionRunning, optionGroups, optionPrice, productPrice } from "@/lib/order/pricing"
import { countDays, countPieces, ofPieces } from "@/lib/order/text"
import { useNow } from "@/lib/order/use-now"
import type { CatalogProduct } from "@/lib/rpc-types"
import { oldPrice } from "@/lib/store/cards"
import { depositApplies, endDay } from "@/lib/store/text"

type Settings = Parameters<typeof depositApplies>[0] & {
  orders_open: boolean
  closed_message: string | null
}

// Price, stock, options, quantity and the button. The price shown is a preview: the database
// prices the order again.
export function BuyBox({
  product,
  settings,
  contactUrl,
}: {
  product: CatalogProduct
  settings: Settings
  contactUrl: string | null
}) {
  const router = useRouter()
  const now = useNow()
  const [optionIds, setOptionIds] = useState<string[]>([])
  const [qty, setQty] = useState(1)
  const [missing, setMissing] = useState<string[]>([])

  const groups = optionGroups(product)
  const price = productPrice(product, optionIds, now)
  const total = price && price.price * qty
  const promotion = price && isPromotionRunning(product.promotion, now) ? product.promotion : null
  const stock = availability(product, qty)
  // The count she typed cannot be met, but fewer pieces can.
  const some = stock === "sold_out" && (product.stock_qty ?? 0) > 0
  const quote = price === null

  function add() {
    const without = groups
      // A single option is an extra she may skip; several are a choice to make.
      .filter(([, options]) => options.length > 1 && !options.some((o) => optionIds.includes(o.id)))
      .map(([name]) => name)
    setMissing(without)
    if (without.length) {
      const group = document.getElementById(`option-${groups.findIndex(([name]) => name === without[0])}`)
      group?.scrollIntoView({ block: "center", behavior: "smooth" })
      group?.focus({ preventScroll: true })
      return
    }
    const view = { label: "عرض السلة", onClick: () => router.push("/order") }
    const held = piecesInCart(product.id)
    if (held > 0 && availability(product, held + qty) === "sold_out") {
      toast.error(`في سلتكِ ${countPieces(held)} منها، ولا يتوفر أكثر من ${ofPieces(product.stock_qty ?? 0)}.`, {
        action: view,
      })
      return
    }
    if (addToCart({ product_id: product.id, qty, option_ids: optionIds }) === "full") {
      toast.error("لا يمكن إضافة المزيد إلى السلة. أكملي هذه الطلبية ثم ابدئي طلبية أخرى.")
      return
    }
    toast.success(quote ? "أُضيفت إلى السلة لطلب عرض السعر" : "أُضيفت إلى السلة", {
      action: view,
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Price price={price && price.price} oldPrice={oldPrice(product, price)} className="text-xl" />
        {promotion && (
          <p className="text-sm text-muted-foreground">
            {promotion.name}
            {promotion.ends_at && <>، العرض سارٍ حتى {endDay(promotion.ends_at)}</>}
          </p>
        )}
        {quote && <p className="text-sm text-muted-foreground">نرسل لكِ عرض السعر بعد الاطلاع على التفاصيل.</p>}
      </div>

      {groups.map(([name, options], index) => {
        const single = options.length === 1
        const error = missing.includes(name)
        return (
          <fieldset
            key={name}
            id={`option-${index}`}
            tabIndex={-1}
            aria-describedby={error ? `option-error-${index}` : undefined}
            className="outline-none"
          >
            <legend className="mb-2 font-semibold">
              {name}
              {single && <span className="font-normal text-muted-foreground"> (اختياري)</span>}
            </legend>
            <div className="flex flex-wrap gap-2">
              {options.map((option) => {
                const checked = optionIds.includes(option.id)
                return (
                  <label key={option.id} className={chipClass(checked)}>
                    <input
                      type={single ? "checkbox" : "radio"}
                      name={`option-${index}`}
                      className="sr-only"
                      checked={checked}
                      onChange={(event) => {
                        const others = optionIds.filter((id) => !options.some((o) => o.id === id))
                        setOptionIds(event.target.checked ? [...others, option.id] : others)
                        setMissing(missing.filter((group) => group !== name))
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
            <FieldMessage id={`option-error-${index}`}>{error ? `اختاري ${name}.` : undefined}</FieldMessage>
          </fieldset>
        )
      })}

      {(stock !== "sold_out" || some) && (
        <div className="flex items-center justify-between gap-4 lg:justify-start">
          <span className="font-semibold">الكمية</span>
          <QtyStepper label={product.name} value={qty} onChange={setQty} className="w-40" />
        </div>
      )}

      <div role="status" className="flex flex-col gap-1 text-sm">
        <StockLine product={product} stock={stock} some={some} />
        {total !== null && stock !== "sold_out" && depositApplies(settings, total, product.is_wedding) && (
          <p className="text-muted-foreground">
            {stock === "ready"
              ? "نرسلها بعد استلام العربون."
              : `نبدأ التحضير بعد استلام العربون (${settings.deposit_percent}%).`}
          </p>
        )}
        {product.is_wedding && (
          <p className="text-muted-foreground">نسألكِ عن تاريخ المناسبة وتفاصيلها في السلة.</p>
        )}
      </div>

      {settings.orders_open ? (
        <div
          data-buy-bar
          className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-bar md:px-6 lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
        >
          {total !== null && (
            <p className="shrink-0 leading-tight">
              <span className="block text-xs text-muted-foreground">المجموع</span>
              <Money amount={total} className="text-lg font-semibold" />
            </p>
          )}
          <Button
            type="button"
            className={`${primaryButton} flex-1 lg:max-w-xs`}
            disabled={stock === "sold_out"}
            onClick={add}
          >
            {stock === "sold_out"
              ? some
                ? "الكمية غير متوفرة"
                : "نفدت"
              : quote
                ? "طلب عرض السعر"
                : stock === "backorder"
                  ? "اطلبيها حسب الطلب"
                  : "أضيفي إلى السلة"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
          <p className="whitespace-pre-line">
            {settings.closed_message ?? "نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً."}
          </p>
          {contactUrl && (
            <Button asChild variant="secondary" className={secondaryButton}>
              <a href={contactUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden />
                مراسلتنا على واتساب
              </a>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

const left = (pieces: number) => `بقيت ${countPieces(pieces)}.`

function StockLine({
  product,
  stock,
  some,
}: {
  product: CatalogProduct
  stock: ReturnType<typeof availability>
  some: boolean
}) {
  const pieces = product.stock_qty ?? 0
  const days = countDays(product.prep_days)
  const [Icon, text] =
    stock === "ready"
      ? [PackageCheck, `جاهزة للإرسال بعد تأكيد الطلبية.${pieces <= 3 ? ` ${left(pieces)}` : ""}`]
      : some
        ? [PackageX, `الكمية المطلوبة غير متوفرة. ${left(pieces)}`]
        : stock === "sold_out"
          ? [PackageX, "نفدت هذه القطعة."]
          : product.is_wedding
            ? [Clock, "تُحضَّر خصيصاً لكِ حسب موعد المناسبة."]
            : stock === "backorder"
              ? [
                  Clock,
                  `${pieces > 0 ? "القطع الجاهزة لا تكفي لهذه الكمية" : "نفدت القطع الجاهزة"}. يمكننا تحضيرها لكِ خلال ${days}.`,
                ]
              : [Clock, `تُحضَّر خصيصاً لكِ خلال ${days}، ثم يُضاف وقت التوصيل.`]
  return (
    <p className="flex items-start gap-2">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      {text}
    </p>
  )
}
