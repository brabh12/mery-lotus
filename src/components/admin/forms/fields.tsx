"use client"

// The controls of ./controls.tsx bound to react-hook-form.
import { useId, type ComponentProps, type ReactNode } from "react"
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form"

import {
  SelectInput,
  TextAreaInput,
  TextInput,
  type SelectOption,
} from "@/components/admin/forms/controls"
import { Switch } from "@/components/ui/switch"

type Base<T extends FieldValues> = {
  // The transformed (output) type is irrelevant to a field.
  control: Control<T, unknown, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  name: FieldPath<T>
  label: ReactNode
  description?: ReactNode
  optional?: boolean
}

type InputExtras = Pick<
  ComponentProps<"input">,
  "type" | "inputMode" | "dir" | "autoComplete" | "placeholder" | "list" | "maxLength" | "autoCapitalize" | "spellCheck" | "enterKeyHint"
> & { suffix?: string }

export function TextField<T extends FieldValues>({
  control, name, label, description, optional, dir, ...input
}: Base<T> & InputExtras) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextInput
          {...input}
          {...field}
          id={id}
          label={label}
          hint={description}
          optional={optional}
          error={fieldState.error?.message}
          ltr={dir === "ltr"}
        />
      )}
    />
  )
}

// Whole numbers: numeric keypad, digits left to right, unit outside the box.
export function NumberField<T extends FieldValues>(props: Base<T> & Pick<InputExtras, "suffix" | "placeholder">) {
  return <TextField {...props} inputMode="numeric" dir="ltr" autoComplete="off" />
}

export function MoneyField<T extends FieldValues>(props: Base<T> & Pick<InputExtras, "placeholder">) {
  return <NumberField {...props} suffix="دج" />
}

export function TextareaField<T extends FieldValues>({
  control, name, label, description, optional, rows = 4, textareaRef,
}: Base<T> & { rows?: number; textareaRef?: (node: HTMLTextAreaElement | null) => void }) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextAreaInput
          {...field}
          ref={(node) => {
            field.ref(node)
            textareaRef?.(node)
          }}
          id={id}
          rows={rows}
          label={label}
          hint={description}
          optional={optional}
          error={fieldState.error?.message}
        />
      )}
    />
  )
}

export function SelectField<T extends FieldValues>({
  control, name, label, description, optional, options, placeholder, onPick,
}: Base<T> & {
  options: SelectOption[]
  placeholder?: string
  onPick?: (value: string) => void // after the field itself changed
}) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SelectInput
          {...field}
          onChange={(value) => {
            field.onChange(value)
            onPick?.(value)
          }}
          id={id}
          label={label}
          hint={description}
          optional={optional}
          error={fieldState.error?.message}
          options={options}
          placeholder={placeholder}
        />
      )}
    />
  )
}

// The whole row is the touch target.
export function SwitchField<T extends FieldValues>({ control, name, label, description }: Omit<Base<T>, "optional">) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
          <span className="flex flex-col">
            <span className="text-sm font-medium">{label}</span>
            {description ? (
              <span id={`${id}-help`} className="text-sm text-muted-foreground">{description}</span>
            ) : null}
          </span>
          <Switch
            id={id}
            ref={field.ref}
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
            onBlur={field.onBlur}
            aria-describedby={description ? `${id}-help` : undefined}
          />
        </label>
      )}
    />
  )
}
