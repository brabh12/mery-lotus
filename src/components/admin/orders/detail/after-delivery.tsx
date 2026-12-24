"use client"

// What is left to do once an order is over: ask for a review, or put returned pieces back.
import { MessageCircle, PackageCheck, Star } from "lucide-react"
import Link from "next/link"

import { useOrigin } from "@/components/admin/copy-button"
import { textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countReviews } from "@/lib/admin/count"
import { countPieces } from "@/lib/order/text"
import { cn } from "@/lib/utils"
import { whatsappUrl } from "@/lib/whatsapp"

export function ReviewRequest({
  name,
  phone,
  reference,
  token,
  reviewCount,
}: {
  name: string
  phone: string
  reference: string
  token: string
  reviewCount: number
}) {
  const origin = useOrigin()
  if (reviewCount > 0) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 rounded-2xl border bg-card px-4 py-2">
        <Star aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
        <span className="flex-1">وصل من هذه الطلبية: {countReviews(reviewCount)}</span>
        <Link href="/admin/reviews" className={textButton}>
          التقييمات
        </Link>
      </p>
    )
  }

  const message = `مرحباً ${name}، نتمنى أن تكون طلبيتكِ ${reference} قد نالت إعجابكِ. يسعدنا أن تشاركينا رأيكِ عبر هذا الرابط: ${origin}/review/${token}. وإن كانت لديكِ أي ملاحظة، راسلينا هنا وسنهتم بها. شكراً لثقتكِ، متجر مريم.`
  const url = whatsappUrl(phone, message)

  return (
    <section aria-labelledby="review-request" className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div>
        <h2 id="review-request" className="text-lg font-semibold">رأي الزبونة</h2>
        <p className="text-sm text-muted-foreground">
          {url
            ? "تُفتح المحادثة برسالة جاهزة فيها رابط التقييم."
            : "رقم الهاتف المسجّل لا يصلح لواتساب. صحّحيه من «تعديل الزبونة»."}
        </p>
      </div>
      {url ? (
        <Button asChild variant="secondary" className="h-12 gap-2">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
            طلب تقييم عبر واتساب
          </a>
        </Button>
      ) : null}
    </section>
  )
}

// A returned order keeps the pieces it took: only she knows whether they can be sold again.
export function ReturnedStock({ items }: { items: { id: string; productId: string; name: string; pieces: number }[] }) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby="returned-stock" className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
      <h2 id="returned-stock" className="flex items-center gap-2 text-lg font-semibold">
        <PackageCheck aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
        هل القطع صالحة للبيع؟
      </h2>
      <p>إن عادت سليمة، أضيفيها بنفسكِ إلى العدد الجاهز:</p>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/admin/products/${item.productId}#stock`} className={cn(textButton, "-ms-2")}>
              {item.name}: {countPieces(item.pieces)}
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        إن غيّرتِ الحالة لاحقاً إلى «ملغاة» تعود القطع إلى العدد وحدها، فلا تضيفيها مرتين.
      </p>
    </section>
  )
}
