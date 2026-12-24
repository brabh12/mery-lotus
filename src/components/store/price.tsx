import { Money } from "@/components/money"
import { OldPrice } from "@/components/order/old-price"
import { cn } from "@/lib/utils"

export function Price({
  price,
  oldPrice,
  from = false,
  className,
}: {
  price: number | null
  oldPrice: number | null
  from?: boolean
  className?: string // size of the current price
}) {
  if (price === null) return <span className="text-sm font-medium text-muted-foreground">السعر حسب الطلب</span>
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span>
        {from && <span className="text-sm text-muted-foreground">ابتداءً من </span>}
        <Money amount={price} className={cn("font-semibold", className)} />
      </span>
      {oldPrice !== null && <OldPrice amount={oldPrice} className="text-sm" />}
    </span>
  )
}
