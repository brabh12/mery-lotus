import { Flower2, Gift, Tag } from "lucide-react"

import type { ProductCardData } from "@/lib/store/cards"
import { cn } from "@/lib/utils"

// The tag tied to a wrapped gift, as on the order reference, pointed towards the reading start.
const SHAPE = "[clip-path:polygon(0_0,calc(100%-0.75rem)_0,100%_50%,calc(100%-0.75rem)_100%,0_100%)]"

// One tag at most: an offer says more than a bundle, a bundle more than a new piece.
export function ProductTag({ card, className }: { card: ProductCardData; className?: string }) {
  const [Icon, label, colors] = card.offer
    ? ([Tag, card.offer.label, "bg-primary text-primary-foreground"] as const)
    : card.isBundle
      ? ([Gift, "علبة مجمّعة", "bg-secondary text-secondary-foreground"] as const)
      : card.isNew
        ? ([Flower2, "جديد", "bg-card text-foreground"] as const)
        : [null, "", ""]
  if (!Icon) return null
  return (
    // The edge follows the point, so it is a second shape behind, not a border.
    <span className={cn("inline-block bg-border p-px", card.offer || card.isBundle ? "bg-transparent" : "", SHAPE, className)}>
      <span className={cn("flex h-6.5 items-center gap-1 ps-4 pe-2.5 text-xs font-medium whitespace-nowrap", colors, SHAPE)}>
        <Icon aria-hidden className="size-3.5" strokeWidth={1.75} />
        {label}
      </span>
    </span>
  )
}
