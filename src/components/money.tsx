import { cn } from "@/lib/utils"
import { formatNumber } from "@/lib/format"

// Isolates the number so "دج" stays after it in Arabic reading order.
export function Money({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      <bdi dir="ltr">{formatNumber(amount)}</bdi> دج
    </span>
  )
}
