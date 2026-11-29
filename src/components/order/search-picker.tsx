"use client"

import { ChevronDown, CircleAlert, LoaderCircle } from "lucide-react"
import { useState } from "react"

import { SheetFrame } from "@/components/order/sheet-frame"
import { control } from "@/components/order/ui"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { searchKey } from "@/lib/order/text"
import { cn } from "@/lib/utils"

export type PickerOption = { value: number; label: string; code?: number }

// A field that opens a full-height searchable list (wilaya, commune).
export function SearchPicker({
  id,
  label,
  placeholder,
  searchLabel,
  options,
  value,
  fallbackLabel,
  error,
  disabled = false,
  loading = false,
  onSelect,
  onClose,
}: {
  id: string
  label: string
  placeholder: string
  searchLabel: string
  options: PickerOption[]
  value: number | null
  fallbackLabel?: string // shown while the options are loading
  error?: string
  disabled?: boolean
  loading?: boolean
  onSelect: (option: PickerOption) => void
  onClose?: () => void
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  const text = selected?.label ?? (value === null ? null : fallbackLabel)

  function close() {
    setOpen(false)
    onClose?.()
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}`}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled || loading}
        onClick={() => setOpen(true)}
        className={cn(
          control,
          "flex w-full items-center justify-between gap-2 rounded-lg border border-input text-start outline-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive"
        )}
      >
        <span className={cn("truncate", !text && "text-muted-foreground")}>
          {loading ? "جارٍ التحميل…" : (text ?? placeholder)}
        </span>
        {loading ? (
          <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin" />
        ) : (
          <ChevronDown aria-hidden className="size-5 shrink-0" />
        )}
      </button>
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {error}
        </p>
      )}

      <SheetFrame open={open} onClose={close} title={label} full>
        <Command
          label={searchLabel}
          className="bg-transparent p-0 **:data-[slot=command-input]:h-full **:data-[slot=input-group]:h-12! **:data-[slot=input-group]:border-input **:data-[slot=input-group]:bg-card **:data-[slot=input-group]:focus-within:ring-2 **:data-[slot=input-group]:focus-within:ring-ring"
          filter={(_value, search, keywords) =>
            searchKey(keywords?.join(" ") ?? "").includes(searchKey(search)) ? 1 : 0
          }
        >
          <CommandInput
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="text-base"
          />
          <CommandList id={`${id}-list`} label={label} className="max-h-none flex-1 pt-2">
            <CommandEmpty>لا توجد نتيجة مطابقة.</CommandEmpty>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={String(option.value)}
                keywords={[option.label, String(option.code ?? "")]}
                data-checked={option.value === value}
                className="min-h-12 px-3 text-base data-selected:bg-accent data-selected:text-accent-foreground"
                onSelect={() => {
                  onSelect(option)
                  setOpen(false)
                }}
              >
                {option.code !== undefined && (
                  <bdi dir="ltr" className="w-7 shrink-0 tabular-nums text-muted-foreground">
                    {String(option.code).padStart(2, "0")}
                  </bdi>
                )}
                <span>{option.label}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </SheetFrame>
    </div>
  )
}
