"use client"

import { ShoppingBag } from "lucide-react"
import Link from "next/link"

import { iconButton } from "@/components/store/ui"
import { useCartCount } from "@/lib/cart/store"
import { countPieces } from "@/lib/order/text"

export function CartLink() {
  const count = useCartCount()
  return (
    <Link href="/order" aria-label={count ? `السلة، ${countPieces(count)}` : "السلة"} className={`${iconButton} relative`}>
      <ShoppingBag aria-hidden className="size-5" strokeWidth={1.75} />
      {count > 0 && (
        <bdi
          dir="ltr"
          aria-hidden
          className="absolute top-0.5 end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground tabular-nums"
        >
          {count > 99 ? "99+" : count}
        </bdi>
      )}
    </Link>
  )
}
