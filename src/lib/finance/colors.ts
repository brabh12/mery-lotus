// Chart colors of the income sources (docs/DESIGN.md, "Charts"). A source keeps its color from
// one period to the next: product categories take slots by their order in the whole catalog.
import type { IncomeBySource } from "@/lib/rpc-types"

const CATEGORY_SLOTS = [1, 2, 3, 4, 6]
const WORKSHOP_SLOT = 5
const OTHER_SLOT = 7 // also sorts last

// categoryIds: every catalog category, in sort order.
export function sourceColor(source: IncomeBySource, categoryIds: string[]) {
  let slot = OTHER_SLOT
  if (source.source === "workshops") slot = WORKSHOP_SLOT
  else if (source.category_id) {
    slot = CATEGORY_SLOTS[categoryIds.indexOf(source.category_id)] ?? OTHER_SLOT
  }
  return { slot, color: slot === OTHER_SLOT ? "var(--chart-other)" : `var(--chart-${slot})` }
}
