// Self-check of the money parser and the calendar-date checks. Not part of the app. Run with:
//   npx esbuild src/lib/schemas/fields.check.ts --bundle --platform=node --log-level=warning | node
import assert from "node:assert/strict"

import { dayParam } from "@/lib/admin/search-params"
import { amount, isCalendarDate, parseAmount } from "@/lib/schemas/fields"

const cases: [string, number | null][] = [
  ["2500", 2500],
  ["٢٥٠٠", 2500],
  ["٢٬٥٠٠٫٠٠", 2500], // Arabic thousands and decimal marks
  ["٢٥٠٠٫٥٠", null],
  ["1.500", 1500],
  ["1,500", 1500],
  ["2 500", 2500],
  ["2500.00", 2500],
  ["2500,00", 2500],
  ["2 500,00 دج", 2500],
  ["2.500,00 DA", 2500],
  ["⁦2 500,00⁩ دج", 2500],
  ["1.000", 1000],
  ["10.00", 10],
  ["2500.50", null],
  ["2500.5", null],
  ["10.5", null],
  ["-500", null],
  ["", null],
]
for (const [typed, expected] of cases) assert.equal(parseAmount(typed), expected, typed)

assert.equal(amount().parse("2 500,00 دج"), 2500)
assert.equal(amount().parse(""), 0)
assert.equal(amount().safeParse("2500.50").success, false)
assert.equal(amount().safeParse("100000001").success, false) // above MAX_AMOUNT

assert.equal(isCalendarDate("2026-02-28"), true)
assert.equal(isCalendarDate("2028-02-29"), true)
assert.equal(isCalendarDate("2026-02-31"), false)
assert.equal(isCalendarDate("2026-13-01"), false)
assert.equal(isCalendarDate("2026-2-1"), false)
assert.equal(isCalendarDate(""), false)
assert.equal(dayParam({ from: "2026-02-31" }, "from"), "") // ignored, not sent to Postgres
assert.equal(dayParam({ from: ["2026-02-28", "x"] }, "from"), "2026-02-28")
assert.equal(dayParam({ from: "0000-01-01" }, "from"), "")

console.log("fields.check: ok")
