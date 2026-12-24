"use client"

// The admin form controls: visible label, 48px, porcelain, error under the field linked with
// aria-describedby. These take value / onChange; ./fields.tsx binds them to react-hook-form.
import { ChevronDown } from "lucide-react"
import { useState, type ComponentProps, type ReactNode } from "react"

import { FieldMessage } from "@/components/field-message"
import { control, focusRing, textArea } from "@/components/order/ui"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toWesternDigits } from "@/lib/format"
import { parseAmount } from "@/lib/schemas/fields"
import { cn } from "@/lib/utils"

export type FieldProps = {
  id: string
  label: ReactNode
  error?: string
  hint?: ReactNode
  optional?: boolean
}

export function FieldFrame({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (اختياري)</span>}
      </label>
      {children}
      <FieldMessage id={`${id}-error`}>{error}</FieldMessage>
      {hint && (
        <div id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </div>
      )}
    </div>
  )
}

function described({ id, error, hint, optional }: FieldProps) {
  return {
    "aria-required": !optional,
    "aria-invalid": !!error,
    "aria-describedby":
      [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
  }
}

export type TextInputProps = FieldProps &
  Omit<ComponentProps<"input">, "id" | "value" | "onChange"> & {
    value: string
    onChange: (value: string) => void
    ltr?: boolean // phones, codes, dates: typed left to right, aligned with the other fields
    suffix?: string // unit shown outside the box
  }

export function TextInput({
  id,
  label,
  error,
  hint,
  optional,
  value,
  onChange,
  ltr = false,
  suffix,
  className,
  ...input
}: TextInputProps) {
  const field = { id, label, error, hint, optional }
  return (
    <FieldFrame {...field}>
      <div className="flex items-center gap-3">
        <Input
          {...input}
          {...described(field)}
          id={id}
          dir={ltr ? "ltr" : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn(control, "min-w-0 flex-1", ltr && "text-end", className)}
        />
        {suffix && <span className="shrink-0 text-muted-foreground">{suffix}</span>}
      </div>
    </FieldFrame>
  )
}

export function PhoneInput(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      type="tel"
      inputMode="tel"
      autoComplete="off"
      ltr
      onChange={(value) => props.onChange(toWesternDigits(value))}
    />
  )
}

export function DateInput(props: TextInputProps) {
  return <TextInput {...props} type="date" ltr className={cn("block", props.className)} />
}

// Empty → null; text parseAmount refuses ("10.5") → NaN, which the order schemas reject.
const typedAmount = (text: string) => (text.trim() ? (parseAmount(text) ?? Number.NaN) : null)

// Whole dinars. The unit stays outside the input (docs/DESIGN.md).
export function AmountInput({
  value,
  onChange,
  ...props
}: FieldProps & {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
}) {
  // The text as typed ("2500." on the way to "2500.00"), until the value changes from outside.
  const [text, setText] = useState("")
  const shown = Object.is(typedAmount(text), value)
    ? text
    : value === null || Number.isNaN(value)
      ? ""
      : String(value)
  return (
    <TextInput
      {...props}
      ltr
      suffix="دج"
      inputMode="numeric"
      autoComplete="off"
      className="tabular-nums"
      value={shown}
      onFocus={(event) => event.target.select()}
      onChange={(typed) => {
        setText(typed)
        onChange(typedAmount(typed))
      }}
    />
  )
}

export function TextAreaInput({
  id,
  label,
  error,
  hint,
  optional,
  value,
  onChange,
  className,
  ...textarea
}: FieldProps &
  Omit<ComponentProps<"textarea">, "id" | "value" | "onChange"> & {
    value: string
    onChange: (value: string) => void
  }) {
  const field = { id, label, error, hint, optional }
  return (
    <FieldFrame {...field}>
      <Textarea
        {...textarea}
        {...described(field)}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(textArea, className)}
      />
    </FieldFrame>
  )
}

// A native select wearing the shop's border and chevron, for forms and filters alike.
export function NativeSelect({ className, ...select }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        {...select}
        className={cn(
          "h-12 w-full appearance-none rounded-lg border border-input bg-card ps-3.5 pe-11 text-base outline-none aria-invalid:border-destructive",
          focusRing,
          className
        )}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute end-3 top-3.5 size-5 text-muted-foreground"
        strokeWidth={1.75}
      />
    </div>
  )
}

export type SelectOption = { value: string; label: string; group?: string }

const renderOption = ({ value, label }: SelectOption) => (
  <option key={value} value={value}>
    {label}
  </option>
)

// The phone's own picker: faster than a custom list for short sets of choices.
export function SelectInput({
  id,
  label,
  error,
  hint,
  optional,
  value,
  onChange,
  options,
  placeholder,
  ...select
}: FieldProps &
  Omit<ComponentProps<"select">, "id" | "value" | "onChange"> & {
    value: string
    onChange: (value: string) => void
    options: SelectOption[]
    placeholder?: string
  }) {
  const field = { id, label, error, hint, optional }
  return (
    <FieldFrame {...field}>
      <NativeSelect
        {...select}
        {...described(field)}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.filter((option) => !option.group).map(renderOption)}
        {[...new Set(options.flatMap((option) => option.group ?? []))].map((group) => (
          <optgroup key={group} label={group}>
            {options.filter((option) => option.group === group).map(renderOption)}
          </optgroup>
        ))}
      </NativeSelect>
    </FieldFrame>
  )
}
