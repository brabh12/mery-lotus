"use client"

// Choosing among a few things by tapping: chips (one of several) and yes / no rows.
import { Check } from "lucide-react"
import type { ReactNode } from "react"

import { FieldMessage } from "@/components/field-message"
import { chipClass } from "@/components/chip"
import { cn } from "@/lib/utils"

// Single choice shown as 44px chips.
export function ChoiceChips<Value extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  hideLegend = false,
}: {
  name: string
  legend: string
  options: { value: Value; label: ReactNode }[]
  value: Value | null
  onChange: (value: Value) => void
  error?: string
  hideLegend?: boolean
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined} className="flex flex-col gap-2">
      <legend className={cn("mb-2 text-sm font-medium", hideLegend && "sr-only")}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = option.value === value
          return (
            <label key={option.value} className={chipClass(checked)}>
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={checked}
                onChange={() => onChange(option.value)}
              />
              {checked && <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />}
              {option.label}
            </label>
          )
        })}
      </div>
      <FieldMessage id={`${name}-error`}>{error}</FieldMessage>
    </fieldset>
  )
}

// A yes / no row: the whole row is the target.
export function CheckRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-3.5 has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-primary outline-hidden"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{children}</span>
    </label>
  )
}
