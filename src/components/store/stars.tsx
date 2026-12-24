import { Star } from "lucide-react"

import { cn } from "@/lib/utils"

export function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} من 5`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn("size-4", n <= Math.round(rating) ? "fill-primary text-primary" : "text-input")}
          strokeWidth={1.75}
        />
      ))}
    </span>
  )
}
