"use client"

import { Plus, Trash2 } from "lucide-react"
import { useFieldArray, useFormState, useWatch, type Control } from "react-hook-form"
import { toast } from "sonner"

import { FieldMessage } from "@/components/field-message"
import { MoneyField, SwitchField, TextField } from "@/components/admin/forms/fields"
import { MoveButtons } from "@/components/admin/forms/sortable"
import { focusRing, outlineButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { MAX_OPTION_GROUPS, MAX_OPTIONS_PER_GROUP, type ProductValues } from "@/lib/schemas/catalog"
import type { productSchema } from "@/lib/schemas/catalog"
import { cn } from "@/lib/utils"
import type * as z from "zod"

type FormControl = Control<ProductValues, unknown, z.output<typeof productSchema>>

const newOption = () => ({ option_id: null, name: "", price_delta: "", is_active: true })
const removeButton = cn("size-11 text-destructive hover:bg-destructive-soft", focusRing)

// Choices such as scent or size. Nothing here is saved until the product is saved.
export function OptionsEditor({ control, groupNames }: { control: FormControl; groupNames: string[] }) {
  const groups = useFieldArray({ control, name: "option_groups" })
  const values = useWatch({ control, name: "option_groups" })

  return (
    <section aria-labelledby="options-title" className="flex flex-col gap-3">
      <div>
        <h2 id="options-title" className="text-lg font-semibold">الخيارات</h2>
        <p className="text-sm text-muted-foreground">
          مثل العطر أو الحجم أو اللون. إذا كان في المجموعة خياران أو أكثر وجب على الزبونة اختيار أحدها،
          والخيار الوحيد إضافة اختيارية.
        </p>
      </div>
      <datalist id="option-group-names">
        {groupNames.map((name) => <option key={name} value={name} />)}
      </datalist>

      {groups.fields.map((group, index) => (
        <OptionGroup
          key={group.id}
          control={control}
          index={index}
          count={groups.fields.length}
          name={values?.[index]?.name?.trim() || `المجموعة ${index + 1}`}
          onMove={(step) => {
            const target = index + step
            if (target >= 0 && target < groups.fields.length) groups.move(index, target)
          }}
          onRemove={() => {
            const removed = values[index]
            groups.remove(index)
            toast("حُذفت المجموعة", {
              action: { label: "تراجع", onClick: () => groups.insert(index, removed) },
            })
          }}
        />
      ))}

      {groups.fields.length < MAX_OPTION_GROUPS ? (
        <Button
          type="button"
          variant="outline"
          className={cn(outlineButton, "gap-2 self-start")}
          onClick={() => groups.append({ name: "", options: [newOption()] })}
        >
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          إضافة مجموعة خيارات
        </Button>
      ) : null}
    </section>
  )
}

function OptionGroup({
  control, index, count, name, onMove, onRemove,
}: {
  control: FormControl
  index: number
  count: number
  name: string
  onMove: (step: -1 | 1) => void
  onRemove: () => void
}) {
  const options = useFieldArray({ control, name: `option_groups.${index}.options` })
  const isQuote = useWatch({ control, name: "is_custom_quote" })
  const { errors } = useFormState({ control, name: `option_groups.${index}.options` })
  const listError = errors.option_groups?.[index]?.options
  const listMessage = listError?.root?.message ?? listError?.message

  return (
    <fieldset className="min-w-0 rounded-2xl border bg-card">
      <legend className="sr-only">{name}</legend>
      <div className="flex flex-col gap-3 p-4">
        <TextField
          control={control}
          name={`option_groups.${index}.name`}
          label="اسم المجموعة"
          placeholder="العطر"
          list="option-group-names"
          maxLength={60}
          autoComplete="off"
        />
        <div className="flex items-center justify-between gap-2">
          {count > 1 ? <MoveButtons name={name} index={index} count={count} onMove={onMove} /> : <span />}
          <button type="button" className={cn(textButton, "text-destructive")} onClick={onRemove}>
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف المجموعة
          </button>
        </div>
      </div>

      <ul className="divide-y border-t">
        {options.fields.map((option, optionIndex) => {
          const prefix = `option_groups.${index}.options.${optionIndex}` as const
          const label = `الخيار ${optionIndex + 1}`
          return (
            <li key={option.id} className="flex flex-col gap-2 p-4">
              <div className={cn("grid items-start gap-3", !isQuote && "grid-cols-[minmax(0,1fr)_8.5rem]")}>
                <TextField control={control} name={`${prefix}.name`} label={label} maxLength={80} autoComplete="off" />
                {isQuote ? null : (
                  <MoneyField control={control} name={`${prefix}.price_delta`} label="زيادة السعر" placeholder="0" />
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="w-28">
                  <SwitchField control={control} name={`${prefix}.is_active`} label="متوفر" />
                </div>
                <div className="flex items-center gap-2">
                  <MoveButtons
                    name={label}
                    index={optionIndex}
                    count={options.fields.length}
                    onMove={(step) => {
                      const target = optionIndex + step
                      if (target >= 0 && target < options.fields.length) options.move(optionIndex, target)
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={removeButton}
                    aria-label={`حذف ${label}`}
                    onClick={() => options.remove(optionIndex)}
                  >
                    <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="border-t p-2">
        {listMessage ? <div className="px-2"><FieldMessage id={`group-${index}-error`}>{listMessage}</FieldMessage></div> : null}
        {options.fields.length < MAX_OPTIONS_PER_GROUP ? (
          <button type="button" className={textButton} onClick={() => options.append(newOption())}>
            <Plus className="size-5" strokeWidth={1.75} aria-hidden />
            إضافة خيار
          </button>
        ) : null}
      </div>
    </fieldset>
  )
}
