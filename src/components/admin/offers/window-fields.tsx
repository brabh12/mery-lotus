"use client"

// "Ends" and "starts" of an announcement, a discount or a coupon.
import { CalendarClock } from "lucide-react"
import type { UseFormReturn } from "react-hook-form"

import { ChoiceChips } from "@/components/admin/forms/choices"
import { DateInput, TextInput } from "@/components/admin/forms/controls"
import { FieldMessage } from "@/components/field-message"
import { textButton } from "@/components/order/ui"
import { formatDate, shopDate, shopTime, shopToday } from "@/lib/format-date"
import { DEFAULT_WINDOW, lastDay, type WindowValues } from "@/lib/schemas/offer-window"
import type { OfferState, OfferWindow } from "@/lib/admin/offers/state"
import { cn } from "@/lib/utils"

const END_CHOICES: { value: WindowValues["end"]; label: string }[] = [
  { value: "today", label: "اليوم" },
  { value: "days3", label: "3 أيام" },
  { value: "week", label: "أسبوع" },
  { value: "date", label: "تاريخ محدد" },
  { value: "none", label: "بلا نهاية" },
]

// The form values of a stored item. A start that has passed is kept as it is.
export function windowDefaults(stored?: OfferWindow & { state: OfferState }): WindowValues {
  if (!stored) return DEFAULT_WINDOW
  const upcoming = stored.state === "scheduled"
  return {
    start: upcoming ? "later" : "keep",
    start_date: upcoming ? shopDate(stored.starts_at) : "",
    start_time: upcoming ? shopTime(stored.starts_at) : DEFAULT_WINDOW.start_time,
    end: stored.ends_at ? "date" : "none",
    end_date: stored.ends_at ? shopDate(stored.ends_at) : "",
  }
}

export function WindowFields<T extends WindowValues>({ form }: { form: UseFormReturn<T, unknown, unknown> }) {
  // Every form that uses these fields spreads windowShape into its schema.
  const { watch, setValue, formState } = form as unknown as UseFormReturn<WindowValues>
  const { start, start_date, start_time, end, end_date } = watch()
  const { errors } = formState
  const set = (name: keyof WindowValues, value: string) =>
    setValue(name, value as never, { shouldDirty: true, shouldValidate: formState.isSubmitted })
  const last = lastDay({ start, start_date, start_time, end, end_date })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <ChoiceChips
          name="offer-end"
          legend="ينتهي"
          options={END_CHOICES}
          value={end}
          onChange={(value) => {
            // "A date" opens on the day the previous choice meant.
            if (value === "date" && !end_date) set("end_date", last)
            set("end", value)
          }}
        />
        {end === "date" ? (
          <DateInput
            id="offer-end-date"
            label="آخر يوم"
            min={start === "later" && start_date ? start_date : shopToday()}
            value={end_date}
            onChange={(value) => set("end_date", value)}
            error={errors.end_date?.message}
          />
        ) : (
          <FieldMessage>{errors.end_date?.message}</FieldMessage>
        )}
        <p className="text-sm text-muted-foreground" role="status">
          {last
            ? `ينتهي ${formatDate(last, "EEEE d MMMM")} قبل منتصف الليل.`
            : end === "none"
              ? "يبقى حتى توقفيه بنفسكِ."
              : ""}
        </p>
      </div>

      {start === "keep" ? null : start === "now" ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span>يبدأ الآن.</span>
          <button type="button" className={cn(textButton, "-ms-1")} onClick={() => set("start", "later")}>
            <CalendarClock aria-hidden className="size-4" strokeWidth={1.75} />
            تأجيل البداية
          </button>
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-3">
            <DateInput
              id="offer-start-date"
              label="يبدأ يوم"
              min={shopToday()}
              value={start_date}
              onChange={(value) => set("start_date", value)}
              error={errors.start_date?.message}
            />
            <TextInput
              id="offer-start-time"
              label="الساعة"
              type="time"
              ltr
              className="block"
              value={start_time}
              onChange={(value) => set("start_time", value.slice(0, 5))}
              error={errors.start_time?.message}
            />
          </div>
          <button type="button" className={cn(textButton, "-ms-2 self-start")} onClick={() => set("start", "now")}>
            يبدأ الآن
          </button>
        </div>
      )}
    </div>
  )
}
