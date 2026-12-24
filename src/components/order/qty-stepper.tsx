"use client"

import { Minus, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

import { toWesternDigits } from "@/lib/format"
import { MAX_QTY } from "@/lib/schemas/order"
import { cn } from "@/lib/utils"
import { focusRing } from "@/components/order/ui"

const stepButton = `flex size-11 shrink-0 items-center justify-center rounded-lg outline-none transition-colors hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:pointer-events-none disabled:opacity-40 ${focusRing}`

// Typing is allowed because wedding favors are ordered by the hundred. With `onRemove`, the
// minus button becomes "remove" at quantity 1.
export function QtyStepper({
  value,
  onChange,
  onRemove,
  label,
  max = MAX_QTY,
  className,
}: {
  value: number
  onChange: (qty: number) => void
  onRemove?: () => void
  label: string
  max?: number // fewer than MAX_QTY when only the ready pieces can be ordered
  className?: string
}) {
  // Non-null only while the field is being edited, so it can be emptied before retyping.
  const [draft, setDraft] = useState<string | null>(null)
  const removes = value <= 1 && onRemove !== undefined

  return (
    <div
      role="group"
      aria-label={`الكمية: ${label}`}
      className={cn(
        "flex h-12 items-center justify-between rounded-lg border border-input bg-card px-0.5",
        className
      )}
    >
      <button
        type="button"
        className={stepButton}
        aria-label={removes ? `حذف ${label}` : "إنقاص الكمية"}
        disabled={!removes && value <= 1}
        onClick={() => (removes ? onRemove() : onChange(value - 1))}
      >
        {removes ? (
          <Trash2 aria-hidden className="size-5" />
        ) : (
          <Minus aria-hidden className="size-5" />
        )}
      </button>
      <input
        inputMode="numeric"
        dir="ltr"
        aria-label="الكمية"
        className="h-11 w-full min-w-0 flex-1 rounded-md bg-transparent text-center text-base font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={draft ?? String(value)}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const digits = toWesternDigits(event.target.value).replace(/\D/g, "").slice(0, 4)
          setDraft(digits)
          const qty = Math.min(Number(digits), max)
          if (qty >= 1) onChange(qty)
        }}
        onBlur={() => setDraft(null)}
      />
      <button
        type="button"
        className={stepButton}
        aria-label="زيادة الكمية"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus aria-hidden className="size-5" />
      </button>
      <span className="sr-only" aria-live="polite">
        {value}
      </span>
    </div>
  )
}
