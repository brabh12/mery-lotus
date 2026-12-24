"use client"

import { Minus, Plus } from "lucide-react"
import { useState } from "react"

import { focusRing } from "@/components/order/ui"
import { toWesternDigits } from "@/lib/format"
import { cn } from "@/lib/utils"

const stepButton = `flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-accent active:bg-accent disabled:pointer-events-none disabled:opacity-40 ${focusRing}`

// − number +, for a count that may be zero. (The shop's QtyStepper starts at 1.)
export function CountStepper({
  label,
  value,
  min,
  max,
  onChange,
  className,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  className?: string
}) {
  // Non-null only while typing, so the field can be emptied first.
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex h-12 items-center rounded-lg border border-input bg-card px-0.5", className)}
    >
      <button type="button" className={stepButton} aria-label={`إنقاص: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <input
        inputMode="numeric"
        dir="ltr"
        aria-label={label}
        className="h-11 w-full min-w-0 flex-1 rounded-md bg-transparent text-center text-base font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={draft ?? String(value)}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const digits = toWesternDigits(event.target.value).replace(/\D/g, "").slice(0, 6)
          setDraft(digits)
          if (digits) onChange(Math.min(Math.max(Number(digits), min), max))
        }}
        onBlur={() => setDraft(null)}
      />
      <button type="button" className={stepButton} aria-label={`زيادة: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
    </div>
  )
}
