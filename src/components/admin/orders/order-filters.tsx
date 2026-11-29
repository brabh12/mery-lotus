"use client"

import { SlidersHorizontal, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react"

import { CheckRow, ChoiceChips } from "@/components/admin/forms/choices"
import { DateInput, SelectInput } from "@/components/admin/forms/controls"
import { SheetFrame } from "@/components/order/sheet-frame"
import { SearchInput } from "@/components/admin/search-input"
import { focusRing, outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import { NO_FILTERS, ordersHref, sheetFilterCount, type OrderFilters } from "@/lib/orders/filters"
import { shortDate } from "@/lib/orders/text"
import { cn } from "@/lib/utils"

const SEARCH_DELAY = 350

// Search box, filter sheet and the filters in force. `children` is the list: it dims while the
// next result is on its way.
export function OrderFiltersBar({
  filters,
  categories,
  today,
  tabs,
  children,
}: {
  filters: OrderFilters
  categories: { id: string; name: string }[]
  today: string
  tabs: ReactNode
  children: ReactNode
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(filters.q)
  const [seen, setSeen] = useState(filters.q)
  const [sent, setSent] = useState([filters.q])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // The address changed from outside (back button, a link): show its search text. A late answer
  // to something typed here must not overwrite what has been typed since.
  if (filters.q !== seen) {
    setSeen(filters.q)
    if (!sent.includes(filters.q)) {
      setQuery(filters.q)
      setSent([filters.q])
    }
  }

  // A search waiting to be sent belongs to the filters it was typed under: drop it when they
  // change (a status tab, "back").
  const scope = ordersHref({ ...filters, q: "", page: 1 })
  useEffect(() => () => clearTimeout(timer.current), [scope])
  // A sheet left open must not reappear when this screen is shown again.
  useLayoutEffect(() => () => setOpen(false), [])

  function go(next: OrderFilters) {
    clearTimeout(timer.current)
    startTransition(() => router.replace(ordersHref(next), { scroll: false }))
  }

  function search(value: string, delay = SEARCH_DELAY) {
    setQuery(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setSent((previous) => [...previous.slice(-4), value.trim()])
      go({ ...filters, q: value.trim(), page: 1 })
    }, delay)
  }

  const count = sheetFilterCount(filters)
  const category = categories.find((c) => c.id === filters.category)
  const range = [
    filters.from && `من ${shortDate(filters.from, today)}`,
    filters.to && `إلى ${shortDate(filters.to, today)}`,
  ]
    .filter(Boolean)
    .join(" ")

  const applied = [
    filters.overdue && { label: "المتأخرة فقط", clear: { overdue: false } },
    filters.wedding && { label: "توزيعات العروس", clear: { wedding: false } },
    category && { label: category.name, clear: { category: "" } },
    range && {
      label: `${filters.dateField === "due" ? "موعد الجاهزية" : "تاريخ الطلبية"} ${range}`,
      clear: { from: "", to: "" },
    },
  ].filter((entry) => !!entry)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <form
          role="search"
          className="min-w-0 flex-1 lg:max-w-md"
          onSubmit={(event) => {
            event.preventDefault()
            search(query, 0)
          }}
        >
          <SearchInput
            aria-label="البحث بالاسم أو الهاتف أو رقم الطلبية"
            placeholder="اسم، هاتف، رقم"
            value={query}
            maxLength={80}
            onChange={(event) => search(event.target.value)}
            inputClassName={cn("[&::-webkit-search-cancel-button]:hidden", query && "pe-11")}
          >
            {query && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => search("", 0)}
                className={cn(
                  "absolute end-0.5 top-0.5 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground",
                  focusRing
                )}
              >
                <X aria-hidden className="size-5" strokeWidth={1.75} />
              </button>
            )}
          </SearchInput>
        </form>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className={cn(outlineButton, "shrink-0 gap-2 px-3.5")}
        >
          <SlidersHorizontal aria-hidden className="size-5" strokeWidth={1.75} />
          تصفية
          {count > 0 && (
            <bdi
              dir="ltr"
              className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground"
            >
              {formatNumber(count)}
            </bdi>
          )}
        </Button>
      </div>

      {tabs}

      {applied.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="عوامل التصفية المطبقة">
          {applied.map((entry) => (
            <li key={entry.label}>
              <button
                type="button"
                onClick={() => go({ ...filters, ...entry.clear, page: 1 })}
                className="flex min-h-11 items-center gap-2 rounded-full border border-input bg-card ps-4 pe-3 text-sm hover:bg-accent"
              >
                {entry.label}
                <X aria-hidden className="size-4" strokeWidth={1.75} />
                <span className="sr-only">، إزالة</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p role="status" className="sr-only">
        {pending ? "جارٍ تحديث القائمة…" : ""}
      </p>
      <div
        aria-busy={pending}
        className={cn("transition-opacity duration-(--duration-base)", pending && "opacity-60")}
      >
        {children}
      </div>

      <SheetFrame open={open} onClose={() => setOpen(false)} title="تصفية الطلبيات">
        <FilterForm
          filters={filters}
          categories={categories}
          onApply={(next) => {
            setOpen(false)
            go(next)
          }}
        />
      </SheetFrame>
    </div>
  )
}

// Mounted each time the sheet opens, so it starts from the filters in force.
function FilterForm({
  filters,
  categories,
  onApply,
}: {
  filters: OrderFilters
  categories: { id: string; name: string }[]
  onApply: (filters: OrderFilters) => void
}) {
  const [draft, setDraft] = useState(filters)
  const change = (values: Partial<OrderFilters>) => setDraft((d) => ({ ...d, ...values }))

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        onApply({ ...draft, page: 1 })
      }}
    >
      <div className="flex flex-col gap-2">
        <CheckRow checked={draft.overdue} onChange={(overdue) => change({ overdue })}>
          المتأخرة فقط
        </CheckRow>
        <CheckRow checked={draft.wedding} onChange={(wedding) => change({ wedding })}>
          توزيعات العروس فقط
        </CheckRow>
      </div>
      <SelectInput
        id="filter-category"
        label="فئة المنتجات"
        value={draft.category}
        onChange={(category) => change({ category })}
        options={[
          { value: "", label: "كل الفئات" },
          ...categories.map((c) => ({ value: c.id, label: c.name })),
        ]}
      />
      <ChoiceChips
        name="filter-date-field"
        legend="الفترة حسب"
        value={draft.dateField}
        onChange={(dateField) => change({ dateField })}
        options={[
          { value: "created", label: "تاريخ الطلبية" },
          { value: "due", label: "موعد الجاهزية" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3">
        <DateInput
          id="filter-from"
          label="من"
          value={draft.from}
          onChange={(from) => change({ from })}
        />
        <DateInput id="filter-to" label="إلى" value={draft.to} onChange={(to) => change({ to })} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className={cn(primaryButton, "flex-1")}>
          عرض النتائج
        </Button>
        <Button
          type="button"
          variant="outline"
          className={outlineButton}
          onClick={() => onApply({ ...NO_FILTERS, status: filters.status, q: filters.q })}
        >
          مسح التصفية
        </Button>
      </div>
    </form>
  )
}
