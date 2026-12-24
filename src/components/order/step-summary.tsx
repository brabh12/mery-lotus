"use client"

import { CalendarCheck, Pencil } from "lucide-react"
import type { ReactNode } from "react"

import { Money } from "@/components/money"
import { DiscountRow, OptionsText } from "@/components/order/cart-step"
import { FileUpload } from "@/components/order/file-upload"
import { OldPrice } from "@/components/order/old-price"
import { PaymentInfo } from "@/components/order/payment-info"
import { countPhotos, PHOTO_REQUEST_NAME, PhotoStrip } from "@/components/order/photo-request"
import { textButton } from "@/components/order/ui"
import { clientText } from "@/lib/client-text"
import { formatDate } from "@/lib/format-date"
import type { Cart } from "@/lib/order/pricing"
import { countPieces } from "@/lib/order/text"
import type { PublicCatalog } from "@/lib/rpc-types"
import type { OrderValues } from "@/lib/schemas/order"
import { whatsappUrl } from "@/lib/whatsapp"

function Section({
  title,
  editLabel,
  onEdit,
  children,
}: {
  title: string
  editLabel: string
  onEdit: () => void
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        <button type="button" className={textButton} aria-label={editLabel} onClick={onEdit}>
          <Pencil aria-hidden className="size-4" />
          تعديل
        </button>
      </div>
      <div className="rounded-xl border bg-card p-4">{children}</div>
    </section>
  )
}

export function StepSummary({
  values,
  cart,
  discount,
  settings,
  wilayaName,
  fee,
  deposit,
  readyDate,
  receipt,
  onReceipt,
  photos,
  onEdit,
}: {
  values: OrderValues
  cart: Cart
  discount: number // of the coupon in values.coupon_code; 0 when it does not apply
  settings: NonNullable<PublicCatalog["settings"]>
  wilayaName: string
  fee: number | null
  deposit: number
  readyDate: string | null
  receipt: File | null
  onReceipt: (file: File | null) => void
  photos: File[]
  onEdit: (step: 1 | 2) => void
}) {
  const { customer, delivery, wedding, notes, photo_request: photoRequest } = values
  const total = cart.subtotal - discount + (fee ?? 0)
  const allReady = cart.hasReady && !cart.hasMade
  const paymentInfo = clientText(settings.payment_info)

  return (
    <div className="flex flex-col gap-6">
      <Section title="طلبيتكِ" editLabel="تعديل المنتجات" onEdit={() => onEdit(1)}>
        <ul className="flex flex-col divide-y">
          {cart.lines.map((line) => (
            <li key={line.key} className="flex items-start justify-between gap-3 py-3 first:pt-0">
              <div className="min-w-0">
                <p className="font-medium">{line.product.name}</p>
                <OptionsText line={line} />
                <p className="text-sm text-muted-foreground">
                  {countPieces(line.qty)}
                  {line.unitPrice !== null && line.qty > 1 && (
                    <>
                      {"، سعر القطعة "}
                      <Money amount={line.unitPrice} />
                    </>
                  )}
                </p>
              </div>
              <p className="shrink-0 font-medium">
                {line.total === null ? (
                  <span className="text-sm text-muted-foreground">حسب الطلب</span>
                ) : (
                  <>
                    <Money amount={line.total} />
                    {line.listPrice !== null && (
                      <OldPrice amount={line.listPrice * line.qty} className="block text-end text-sm" />
                    )}
                  </>
                )}
              </p>
            </li>
          ))}
          {photoRequest && (
            <li className="flex flex-col gap-2 py-3 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{PHOTO_REQUEST_NAME}</p>
                  <p className="text-sm text-muted-foreground">{countPhotos(photos.length)}</p>
                </div>
                <p className="shrink-0 text-sm text-muted-foreground">حسب الطلب</p>
              </div>
              <PhotoStrip photos={photos} size="size-16" />
              <p className="whitespace-pre-line break-words text-sm">{photoRequest.description}</p>
            </li>
          )}
        </ul>
        {cart.isWedding && wedding.event_date && (
          <div className="border-t py-3 text-sm">
            <p>
              <span className="text-muted-foreground">تاريخ المناسبة: </span>
              {formatDate(wedding.event_date)}
            </p>
            {wedding.guest_count && (
              <p>
                <span className="text-muted-foreground">عدد المدعوين: </span>
                <bdi dir="ltr">{wedding.guest_count}</bdi>
              </p>
            )}
            {wedding.theme_notes && (
              <p className="whitespace-pre-line break-words">
                <span className="text-muted-foreground">الألوان والطابع: </span>
                {wedding.theme_notes}
              </p>
            )}
          </div>
        )}
        <dl className="flex flex-col gap-1 border-t pt-3">
          {cart.hasPriced && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">المنتجات</dt>
              <dd>
                <Money amount={cart.subtotal} />
              </dd>
            </div>
          )}
          {discount > 0 && <DiscountRow code={values.coupon_code} amount={discount} />}
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">التوصيل</dt>
            <dd>{fee === null ? "غير متاح" : <Money amount={fee} />}</dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t pt-3 text-xl font-semibold">
            <dt>{cart.hasQuote ? "المجموع الأولي" : "المجموع"}</dt>
            <dd>
              <Money amount={total} />
            </dd>
          </div>
        </dl>
        {cart.hasQuote && (
          <p className="mt-2 text-sm text-muted-foreground">
            لا يشمل هذا المجموع المنتجات حسب الطلب. نرسل لكِ سعرها قبل بدء التحضير.
          </p>
        )}
      </Section>

      <Section title="التوصيل" editLabel="تعديل معلومات التوصيل" onEdit={() => onEdit(2)}>
        <p className="font-medium break-words">{customer.name}</p>
        <p>
          <bdi dir="ltr" className="tabular-nums">
            {customer.phone}
          </bdi>
        </p>
        <p className="mt-2">
          {delivery.type === "home" ? "التوصيل إلى المنزل" : "الاستلام من مكتب التوصيل"}
          {"، "}
          {wilayaName}
          {delivery.commune_name && `، ${delivery.commune_name}`}
        </p>
        {delivery.type === "home" && <p className="break-words">{delivery.address}</p>}
        {notes.trim() && (
          <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">
            {notes}
          </p>
        )}
      </Section>

      <section
        aria-labelledby="deposit-title"
        className="flex flex-col gap-3 rounded-xl bg-secondary p-4 text-secondary-foreground"
      >
        {deposit > 0 ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="deposit-title" className="text-lg font-semibold">
                العربون المطلوب
              </h2>
              <p className="text-xl font-semibold">
                <Money amount={deposit} />
              </p>
            </div>
            <p className="text-sm">
              {allReady ? "نرسلها بعد استلام العربون." : "نبدأ التحضير بعد استلام العربون."} المبلغ المتبقي بعده:{" "}
              <Money amount={Math.max(total - deposit, 0)} />
            </p>
            <div className="border-y border-secondary-foreground/20 py-3">
              <p className="text-sm font-semibold">طريقة الدفع</p>
              {paymentInfo ? (
                <PaymentInfo text={paymentInfo} />
              ) : (
                <p>نرسل لكِ معلومات الدفع عبر واتساب بعد استلام الطلبية.</p>
              )}
            </div>
            <FileUpload
              kind="deposit_receipt"
              label="وصل دفع العربون"
              help={
                whatsappUrl(settings.whatsapp_number)
                  ? "يمكنكِ أيضاً إرسال الوصل لاحقاً عبر واتساب."
                  : "إن لم يكن الوصل معكِ الآن، سنتواصل معكِ لاستلامه."
              }
              file={receipt}
              onChange={onReceipt}
            />
          </>
        ) : (
          <>
            <h2 id="deposit-title" className="text-lg font-semibold">
              {cart.hasQuote ? "طلب تسعيرة" : "العربون"}
            </h2>
            <p className="text-sm">
              {cart.hasQuote
                ? "لا يُطلب أي دفع الآن. نتواصل معكِ بالسعر، ثم نتفق على العربون."
                : "لا يُطلب عربون لهذه الطلبية."}
            </p>
          </>
        )}
      </section>

      {cart.hasReady && cart.hasMade && (
        <p className="rounded-xl border bg-card p-4">تُرسل طلبيتكِ كاملة عند جاهزية كل القطع.</p>
      )}

      {allReady && !cart.isWedding ? (
        <p className="flex items-start gap-3 rounded-xl border bg-card p-4">
          <CalendarCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <span className="font-semibold">قطعكِ جاهزة للإرسال بعد تأكيد الطلبية.</span>
        </p>
      ) : readyDate && (
        <p className="flex items-start gap-3 rounded-xl border bg-card p-4">
          <CalendarCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="block text-sm text-muted-foreground">
              الموعد المتوقع لجاهزية الطلبية
            </span>
            <span className="font-semibold">{formatDate(readyDate)}</span>
            <span className="block text-sm text-muted-foreground">
              {cart.hasQuote ? "يتأكد الموعد عند الاتفاق على السعر." : "يُضاف إليه وقت التوصيل."}
            </span>
          </span>
        </p>
      )}
    </div>
  )
}
