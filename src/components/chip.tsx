import { focusRing } from "@/components/order/ui"
import { cn } from "@/lib/utils"

// The one chip look: product options, filters, period and tab choices. Selected adds a blush
// fill and a 2px rose edge; the caller adds the check icon. Server and client safe.
export function chipClass(checked: boolean, className?: string): string {
  return cn(
    "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2",
    focusRing,
    checked
      ? "border-primary bg-accent font-medium text-accent-foreground ring-1 ring-primary"
      : "border-input bg-card hover:bg-accent hover:text-accent-foreground",
    className
  )
}
