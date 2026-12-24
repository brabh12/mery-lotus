import { PackageCheck, Star } from "lucide-react"
import Link from "next/link"

import { Photo } from "@/components/store/photo"
import { Price } from "@/components/store/price"
import { ProductTag } from "@/components/store/product-tag"
import { ofPieces } from "@/lib/order/text"
import type { ProductCardData } from "@/lib/store/cards"
import { endDay } from "@/lib/store/text"
import { cn } from "@/lib/utils"

const cardGrid = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4"

export function ProductCard({
  card,
  eager = false,
  wide = false,
}: {
  card: ProductCardData
  eager?: boolean
  wide?: boolean // alone in its row: the photo beside the text
}) {
  return (
    <Link
      href={`/product/${card.code}`}
      prefetch
      className={cn(
        "group relative flex h-full overflow-hidden rounded-xl border bg-card transition-colors hover:border-input focus-visible:outline-offset-0",
        wide ? "max-w-xl items-stretch" : "flex-col"
      )}
    >
      <Photo
        path={card.image}
        sizes="(min-width: 1168px) 264px, (min-width: 768px) 32vw, 46vw"
        eager={eager}
        className={cn("aspect-[4/5]", wide ? "w-2/5 shrink-0" : "w-full")}
      />
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="font-semibold leading-snug wrap-anywhere group-hover:text-primary">{card.name}</span>
        {card.isBundle && card.pieces > 0 && (
          <span className="text-xs text-muted-foreground">تضم {ofPieces(card.pieces)}</span>
        )}
        <Price price={card.price} oldPrice={card.oldPrice} from={card.from} />
        {card.offer?.ends && (
          <span className="text-xs text-muted-foreground">حتى {endDay(card.offer.ends)}</span>
        )}
        <span className="mt-auto flex items-center gap-1 pt-1 text-xs text-muted-foreground">
          {card.stock === "ready" && <PackageCheck aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />}
          {card.stockLine}
        </span>
        {card.rating && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star aria-hidden className="size-3.5 fill-primary text-primary" />
            <span className="sr-only">التقييم</span>
            <bdi dir="ltr" className="tabular-nums">
              {card.rating.average}
            </bdi>
            <span>
              <span className="sr-only">من 5، عدد الآراء </span>
              <bdi dir="ltr">({card.rating.count})</bdi>
            </span>
          </span>
        )}
      </span>
      <ProductTag card={card} className="absolute top-2 start-2" />
    </Link>
  )
}

export function ProductGrid({ cards, eager = 0 }: { cards: ProductCardData[]; eager?: number }) {
  if (cards.length === 1) return <ProductCard card={cards[0]} wide />
  return (
    <ul className={cardGrid}>
      {cards.map((card, index) => (
        <li key={card.code} className="min-w-0">
          <ProductCard card={card} eager={index < eager} />
        </li>
      ))}
    </ul>
  )
}
