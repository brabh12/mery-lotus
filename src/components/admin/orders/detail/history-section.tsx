// The audit log (order_events), newest first. Server component.
import { ChevronDown } from "lucide-react"

import { Section } from "@/components/admin/orders/detail/section"
import { textButton } from "@/components/order/ui"
import { formatDate } from "@/lib/format-date"
import type { HistoryEntry } from "@/lib/orders/types"
import { cn } from "@/lib/utils"

const RECENT = 2

export function HistorySection({ history }: { history: HistoryEntry[] }) {
  const older = history.slice(RECENT)

  return (
    <Section title="سجل التعديلات">
      {history.length === 0 ? (
        <p className="text-muted-foreground">لا توجد تعديلات مسجّلة.</p>
      ) : (
        <Entries entries={history.slice(0, RECENT)} />
      )}
      {older.length > 0 && (
        <details className="group mt-2">
          <summary
            className={cn(textButton, "-ms-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
          >
            <ChevronDown aria-hidden className="size-4 group-open:rotate-180" strokeWidth={1.75} />
            <span className="group-open:hidden">عرض السجل كاملاً</span>
            <span className="hidden group-open:inline">إخفاء التعديلات القديمة</span>
          </summary>
          <div className="mt-2">
            <Entries entries={older} />
          </div>
        </details>
      )}
    </Section>
  )
}

function Entries({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ol className="divide-y">
      {entries.map((entry) => (
        <li key={entry.key} className="py-3 first:pt-0 last:pb-0">
          <p className="text-sm text-muted-foreground">
            <time dateTime={entry.at}>{formatDate(entry.at, "d MMMM yyyy، HH:mm")}</time>
            {" · "}
            <bdi>{entry.actor}</bdi>
          </p>
          <ul className="mt-1 ms-5 flex list-disc flex-col gap-1 marker:text-muted-foreground">
            {entry.lines.map((line, index) => (
              <li key={index} className="text-sm wrap-anywhere">
                {line}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}
