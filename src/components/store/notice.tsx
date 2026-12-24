import { MessageCircle } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { LotusMark } from "@/components/lotus-mark"
import { outlineButton, secondaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

// What a store page says when it has nothing to list. Always leaves a way forward.
export function StoreNotice({
  title,
  message,
  heading: Heading = "h1",
  photoRequests = false,
  contactUrl,
  children,
}: {
  title: string
  message: string
  heading?: "h1" | "h2"
  photoRequests?: boolean
  contactUrl?: string | null
  children?: ReactNode
}) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <LotusMark className="size-20" />
      <Heading className="text-2xl font-semibold">{title}</Heading>
      <p className="text-pretty whitespace-pre-line text-muted-foreground">{message}</p>
      <div className="mt-3 flex w-full flex-wrap justify-center gap-3 *:flex-1">
        {children}
        {photoRequests && (
          <Button asChild variant="outline" className={outlineButton}>
            <Link href="/order?photo=1">الطلب من صورة</Link>
          </Button>
        )}
        {contactUrl && (
          <Button asChild variant="secondary" className={secondaryButton}>
            <a href={contactUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden />
              مراسلتنا على واتساب
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}

export function CatalogUnavailable({ path }: { path: string }) {
  return (
    <StoreNotice title="تعذّر تحميل المنتجات" message="نعتذر منكِ، أعيدي المحاولة بعد قليل.">
      <Button asChild variant="outline" className={outlineButton}>
        {/* A full reload on purpose: the point is to ask the server again. */}
        <a href={path}>إعادة المحاولة</a>
      </Button>
    </StoreNotice>
  )
}

export function CatalogHidden({ photoRequests, contactUrl }: { photoRequests: boolean; contactUrl: string | null }) {
  return (
    <StoreNotice
      title="المنتجات غير معروضة حالياً"
      message={
        photoRequests
          ? "يمكنكِ إرسال صورة لما يعجبكِ، ونرسل لكِ عرض السعر."
          : "نعمل على تحديث المتجر. يسعدنا عودتكِ لاحقاً."
      }
      photoRequests={photoRequests}
      contactUrl={contactUrl}
    />
  )
}
