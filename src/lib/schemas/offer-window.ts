// When an announcement, a discount or a coupon starts and ends. Shared by the three forms and
// their Server Actions. Everything ends at 23:59 in Algiers.
import * as z from "zod"

import { shopInstant, shopToday } from "@/lib/format-date"
import { addDays } from "@/lib/order/pricing"
import { isCalendarDate } from "@/lib/schemas/fields"

export const windowShape = {
  start: z.enum(["now", "later", "keep"]), // keep: an item that already started
  start_date: z.string(),
  start_time: z.string(),
  end: z.enum(["today", "days3", "week", "date", "none"]),
  end_date: z.string(),
}
export type WindowValues = { [K in keyof typeof windowShape]: z.input<(typeof windowShape)[K]> }

export const DEFAULT_WINDOW: WindowValues = {
  start: "now",
  start_date: "",
  start_time: "09:00",
  end: "week",
  end_date: "",
}

const END_DAYS = { today: 0, days3: 3, week: 7 } as const

const firstDay = (values: WindowValues) =>
  values.start === "later" && isCalendarDate(values.start_date) ? values.start_date : shopToday()

// The last day of the offer, "YYYY-MM-DD"; "" when there is none (or none chosen yet).
export function lastDay(values: WindowValues): string {
  if (values.end === "none") return ""
  if (values.end === "date") return isCalendarDate(values.end_date) ? values.end_date : ""
  return addDays(firstDay(values), END_DAYS[values.end])
}

// starts_at is left out for "keep": the stored start stays.
export function windowInstants(values: WindowValues): { starts_at?: string; ends_at: string | null } {
  const end = lastDay(values)
  const ends_at = end ? shopInstant(end, "23:59") : null
  if (values.start === "keep") return { ends_at }
  return {
    starts_at:
      values.start === "later"
        ? shopInstant(values.start_date, values.start_time)
        : new Date().toISOString(),
    ends_at,
  }
}

type Problem = { path: string; message: string }

// The first thing wrong with the dates, reported by each form's schema.
export function windowProblem(values: WindowValues): Problem | null {
  if (values.start === "later") {
    if (!isCalendarDate(values.start_date)) {
      return { path: "start_date", message: "اختاري يوم البداية." }
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(values.start_time)) {
      return { path: "start_time", message: "اختاري ساعة البداية." }
    }
    if (Date.parse(shopInstant(values.start_date, values.start_time)) <= Date.now()) {
      return { path: "start_date", message: "هذا الموعد فات. اختاري موعداً قادماً أو «الآن»." }
    }
  }
  const last = lastDay(values)
  if (values.end === "date" && !last) return { path: "end_date", message: "اختاري يوم النهاية." }
  if (last) {
    const begins =
      values.start === "later" ? Date.parse(shopInstant(values.start_date, values.start_time)) : Date.now()
    if (Date.parse(shopInstant(last, "23:59")) <= begins) {
      return { path: "end_date", message: "هذه النهاية قبل البداية أو قد مضت. اختاري يوماً بعدها." }
    }
  }
  return null
}
