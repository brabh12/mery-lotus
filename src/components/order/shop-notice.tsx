import { MessageCircle } from "lucide-react"
import type { ReactNode } from "react"

import { BrandHeader } from "@/components/order/brand-header"
import { secondaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

// Full-page message when there is no form to show (shop closed, nothing to order, load error).
export function ShopNotice({
  shopName,
  title,
  message,
  contactUrl,
  children,
}: {
  shopName: string
  title: string
  message?: string
  contactUrl?: string | null
  children?: ReactNode
}) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 p-4 md:p-6">
      <BrandHeader shopName={shopName} />
      <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {message && <p className="whitespace-pre-line text-muted-foreground">{message}</p>}
        {contactUrl && (
          <Button asChild variant="secondary" className={`${secondaryButton} mt-3 w-full`}>
            <a href={contactUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden />
              مراسلتنا على واتساب
            </a>
          </Button>
        )}
        {children}
      </div>
    </main>
  )
}
