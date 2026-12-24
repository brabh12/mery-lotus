"use client"

import { ExternalLink } from "lucide-react"

import { CopyButton, useOrigin } from "@/components/admin/copy-button"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The product's address, for a story or a message.
export function ProductLink({ code, visible }: { code: number; visible: boolean }) {
  const path = `/product/${code}`
  const origin = useOrigin()
  return (
    <section aria-labelledby="product-link-title" className="mb-8 flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <h2 id="product-link-title" className="text-lg font-semibold">رابط المنتج</h2>
      <p dir="ltr" className="rounded-lg bg-muted p-3 text-sm wrap-anywhere select-all">
        {origin}
        {path}
      </p>
      {visible ? (
        <div className="flex flex-wrap gap-2">
          <CopyButton text={`${origin}${path}`} label="نسخ الرابط" success="نُسخ الرابط" />
          <Button asChild variant="outline" className={cn(outlineButton, "gap-2")}>
            <a href={path} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden className="size-5 rtl:-scale-x-100" strokeWidth={1.75} />
              فتح الصفحة
            </a>
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">المنتج مخفي الآن. أظهريه ليعمل الرابط.</p>
      )}
    </section>
  )
}
