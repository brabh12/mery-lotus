import { CircleCheckBig, MessageCircle, TriangleAlert } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CornerSprays } from "@/components/backdrop"
import { LotusMark } from "@/components/lotus-mark"
import { Money } from "@/components/money"
import { LotusDraw } from "@/components/order/lotus-draw"
import { PaymentInfo } from "@/components/order/payment-info"
import { ReferenceTag } from "@/components/order/reference-tag"
import { primaryButton, secondaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getPublicCatalog } from "@/lib/catalog"
import { clientText } from "@/lib/client-text"
import { formatDate } from "@/lib/format-date"
import { getLastOrderSummary } from "@/lib/order/last-order-summary"
import { countPieces } from "@/lib/order/text"
import { whatsappUrl } from "@/lib/whatsapp"

export const metadata: Metadata = {
  title: "وصلتنا طلبيتكِ · Mery's LotuS",
  robots: { index: false },
}

const REFERENCE = /^ML-\d{4}-\d{4,9}$/

export default function SuccessPage({ searchParams }: PageProps<"/order/success">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center gap-6 px-4 py-8 md:px-6 md:py-10 [&_.lucide]:stroke-[1.75]">
      <CornerSprays className="lg:hidden" />
      <Suspense fallback={<SuccessSkeleton />}>
        <Success searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Success({
  searchParams,
}: {
  searchParams: PageProps<"/order/success">["searchParams"]
}) {
  const { ref, upload, photos } = await searchParams

  if (typeof ref !== "string" || !REFERENCE.test(ref)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <LotusMark className="size-24" />
        <h1 className="text-2xl font-semibold">لا توجد طلبية لعرضها</h1>
        <Button asChild className={`${primaryButton} w-full`}>
          <Link href="/shop">تصفّح المنتجات</Link>
        </Button>
      </div>
    )
  }

  const [order, catalog] = await Promise.all([getLastOrderSummary(ref), getPublicCatalog()])
  const settings = catalog?.settings

  const receiptReceived = order?.attached.includes("deposit_receipt") ?? false
  // A photo request whose pictures did not arrive: the owner needs them to price it.
  const photosSent = Math.min(Math.max(Number(photos) || 1, 1), 3)
  const photosMissing =
    !!order?.photo_request &&
    order.attached.filter((kind) => kind === "request_photo").length < photosSent
  const allReady = !!order && order.items.length > 0 && order.items.every((i) => i.stock_taken > 0)
  const depositDue = order !== null && order.deposit_required > 0
  // The browser can report a failure for a file that did arrive (lost reply).
  const nothingMissing =
    order !== null &&
    (!depositDue || receiptReceived) &&
    (!order.is_wedding || order.attached.includes("reference")) &&
    !photosMissing
  const message = [
    `مرحباً، أرسلتُ الطلبية رقم ${ref}.`,
    photosMissing ? "سأرسل صور المنتج هنا." : "",
    depositDue && !receiptReceived ? "سأرسل وصل دفع العربون هنا." : "",
  ]
    .filter(Boolean)
    .join(" ")
  const contactUrl = whatsappUrl(settings?.whatsapp_number, message)
  const paymentInfo = clientText(settings?.payment_info)

  return (
    <>
      <div className="flex flex-col items-center gap-3 text-center">
        <LotusDraw />
        <h1 className="text-3xl font-semibold">وصلتنا طلبيتكِ، شكراً لكِ.</h1>
        <p className="text-muted-foreground">
          {order?.is_quote
            ? "نتواصل معكِ بعرض السعر بعد الاطلاع على التفاصيل."
            : "نتواصل معكِ لتأكيدها. احتفظي برقم الطلبية."}
        </p>
      </div>

      <ReferenceTag reference={ref} />

      {(upload === "failed" || photosMissing) && !nothingMissing && (
        <p
          role="alert"
          className="flex w-full items-start gap-2 rounded-xl bg-warning-soft p-4 text-warning-soft-foreground"
        >
          <TriangleAlert aria-hidden className="mt-1 size-5 shrink-0" />
          {photosMissing
            ? contactUrl
              ? "سُجّلت طلبيتكِ، لكن تعذّر رفع صور المنتج. أرسليها لنا عبر واتساب لنحدّد السعر."
              : "سُجّلت طلبيتكِ، لكن تعذّر رفع صور المنتج. سنتواصل معكِ على رقمكِ لاستلامها."
            : contactUrl
              ? "سُجّلت طلبيتكِ، لكن تعذّر رفع الملف المرفق. أرسليه لنا عبر واتساب."
              : "سُجّلت طلبيتكِ، لكن تعذّر رفع الملف المرفق. سنتواصل معكِ على رقمكِ لاستلامه."}
        </p>
      )}

      {receiptReceived && (
        <p className="flex w-full items-start gap-2 rounded-xl bg-success-soft p-4 text-success-soft-foreground">
          <CircleCheckBig aria-hidden className="mt-1 size-5 shrink-0" />
          وصلنا وصل الدفع، وسنتحقق منه.
        </p>
      )}

      {order && depositDue && !receiptReceived && (
        <section
          aria-labelledby="deposit-title"
          className="flex w-full flex-col gap-3 rounded-xl bg-secondary p-4 text-secondary-foreground"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="deposit-title" className="text-lg font-semibold">
              العربون المطلوب
            </h2>
            <p className="text-xl font-semibold">
              <Money amount={order.deposit_required} />
            </p>
          </div>
          <div className="border-y border-secondary-foreground/20 py-3">
            <p className="text-sm font-semibold">طريقة الدفع</p>
            {paymentInfo ? (
              <PaymentInfo text={paymentInfo} />
            ) : (
              <p>نرسل لكِ معلومات الدفع عبر واتساب.</p>
            )}
          </div>
          <p className="text-sm">
            {contactUrl
              ? "بعد الدفع، أرسلي صورة الوصل عبر واتساب مع رقم الطلبية."
              : "بعد الدفع، سنتواصل معكِ على رقمكِ لاستلام صورة الوصل."}{" "}
            {allReady ? "نرسل طلبيتكِ بعد استلام العربون." : "نبدأ التحضير بعد استلام العربون."}
          </p>
        </section>
      )}

      {/* Right under the deposit: sending the receipt is the next thing to do. */}
      {contactUrl && (
        <Button asChild variant="secondary" className={`${secondaryButton} w-full gap-2`}>
          <a href={contactUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            إرسال رسالة على واتساب
          </a>
        </Button>
      )}

      {order && (
        <section aria-labelledby="summary-title" className="flex w-full flex-col gap-2">
          <h2 id="summary-title" className="text-xl font-semibold">
            ملخّص الطلبية
          </h2>
          <div className="rounded-xl border bg-card p-4">
            <ul className="flex flex-col divide-y">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2 first:pt-0">
                  <span className="min-w-0">
                    <span className="block font-medium">{item.name_snapshot}</span>
                    <span className="text-sm text-muted-foreground">{countPieces(item.qty)}</span>
                  </span>
                  <span className="shrink-0">
                    {item.is_custom_quote ? (
                      <span className="text-sm text-muted-foreground">حسب الطلب</span>
                    ) : (
                      <Money amount={item.line_total ?? 0} />
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1 border-t pt-3">
              {order.discount > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">
                    {order.coupon_code ? (
                      <>
                        خصم الكود <bdi dir="ltr">{order.coupon_code}</bdi>
                      </>
                    ) : (
                      "التخفيض"
                    )}
                  </dt>
                  <dd>
                    <span aria-hidden>−</span>
                    <Money amount={order.discount} />
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">التوصيل</dt>
                <dd>
                  <Money amount={order.delivery_fee} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-xl font-semibold">
                <dt>{order.is_quote ? "المجموع الأولي" : "المجموع"}</dt>
                <dd>
                  <Money amount={order.total} />
                </dd>
              </div>
            </dl>
            {allReady && !order.is_wedding ? (
              <p className="mt-3 border-t pt-3 font-semibold">قطعكِ جاهزة للإرسال بعد تأكيد الطلبية.</p>
            ) : order.due_date && (
              <p className="mt-3 border-t pt-3">
                <span className="block text-sm text-muted-foreground">
                  الموعد المتوقع لجاهزية الطلبية
                </span>
                <span className="font-semibold">{formatDate(order.due_date)}</span>
              </p>
            )}
          </div>
        </section>
      )}

      <Link href="/shop" className={`${textButton} text-base`}>
        متابعة التسوق
      </Link>
    </>
  )
}

function SuccessSkeleton() {
  return (
    <div className="flex w-full flex-col items-center gap-6" role="status">
      <span className="sr-only">جارٍ التحميل…</span>
      <Skeleton className="h-16 w-28" />
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-20 w-full max-w-xs" />
      <Skeleton className="h-48 w-full" />
    </div>
  )
}
