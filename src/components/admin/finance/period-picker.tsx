// Preset periods are links; the custom one is a plain GET form, so the address holds the choice.
import { Check } from "lucide-react"
import Form from "next/form"
import Link from "next/link"

import { chipClass } from "@/components/chip"
import { control, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PERIOD_PRESETS, financeHref, type Period } from "@/lib/finance/period"
import { cn } from "@/lib/utils"

export function PeriodPicker({ period }: { period: Period }) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <nav aria-label="الفترة">
        <ul className="flex flex-wrap gap-2">
          {PERIOD_PRESETS.map(({ key, label }) => {
            const current = key === period.key
            return (
              <li key={key}>
                <Link
                  // "Custom" starts from the dates on screen.
                  href={financeHref("", { ...period, key })}
                  aria-current={current ? "true" : undefined}
                  className={chipClass(current)}
                >
                  {current && <Check aria-hidden className="size-4" strokeWidth={1.75} />}
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {period.key === "custom" && (
        <Form
          // Next keeps visited pages alive: a new range starts the fields afresh.
          key={`${period.from}:${period.to}`}
          action="/admin/finance"
          className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <input type="hidden" name="period" value="custom" />
          <DateField name="from" label="من تاريخ" value={period.from} />
          <DateField name="to" label="إلى تاريخ" value={period.to} />
          <Button type="submit" className={cn(primaryButton, "col-span-2 sm:col-span-1")}>
            عرض الفترة
          </Button>
        </Form>
      )}
    </div>
  )
}

function DateField({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
      {label}
      <Input
        type="date"
        name={name}
        defaultValue={value}
        min="2000-01-01"
        max="2099-12-31"
        required
        className={cn(control, "min-w-0 font-normal")}
      />
    </label>
  )
}
