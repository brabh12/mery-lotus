import { Money } from "@/components/money"
import { cn } from "@/lib/utils"

// The price before a promotion. Screen readers do not announce a strike, so it is said in words.
export function OldPrice({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cn("font-normal text-muted-foreground", className)}>
      <span className="sr-only">بدلاً من </span>
      <s>
        <Money amount={amount} />
      </s>
    </span>
  )
}
