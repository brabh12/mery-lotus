"use client"

import { Check, Search, SlidersHorizontal, X } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { chipClass } from "@/components/chip"
import { outlineButton, primaryButton, textButton } from "@/components/order/ui"
import { Drawer } from "@/components/store/drawer"
import { ProductCard } from "@/components/store/product-card"
import { searchField } from "@/components/store/ui"
import { Button } from "@/components/ui/button"
import type { ProductCardData } from "@/lib/store/cards"
import {
  applyFilters,
  filterQuery,
  NO_FILTERS,
  priceSteps,
  readFilters,
  SORTS,
  type ShopFilters,
} from "@/lib/store/filters"
import { countProducts } from "@/lib/store/text"
import { formatDZD } from "@/lib/format"
import { cn } from "@/lib/utils"

const PAGE = 24
const FILTERS_FROM = 8 // products; fewer are read faster than filtered

type Category = { id: string; code: number; name: string }

type ShopProps = {
  cards: ProductCardData[]
  categories: Category[]
  current?: number // the category page this is; its cards are already the category's
  photoRequests: boolean
}

// The filters live in the address, so a filtered shop can be shared, linked from an
// announcement and returned to with the back button.
export function ShopBrowser(props: ShopProps) {
  const filters = readFilters(useSearchParams())
  const query = filterQuery(filters)
  return (
    <ShopView
      {...props}
      filters={filters}
      onChange={(next) =>
        window.history.replaceState(null, "", window.location.pathname + filterQuery({ ...filters, ...next }))
      }
      key={props.current}
      listKey={query}
    />
  )
}

// Also the prerendered page: with no filters it needs nothing from the browser.
export function ShopView({
  cards,
  categories,
  current,
  photoRequests,
  filters = NO_FILTERS,
  onChange = () => {},
  listKey = "",
}: ShopProps & {
  filters?: ShopFilters
  onChange?: (next: Partial<ShopFilters>) => void
  listKey?: string
}) {
  const [open, setOpen] = useState(false)
  const category = current ? null : categories.find((c) => c.code === filters.category)
  const found = applyFilters(cards, current ? { ...filters, category: null } : filters, category?.id ?? null)
  const filterable = cards.length >= FILTERS_FROM
  const steps = priceSteps(cards)

  const active: { label: string; off: Partial<ShopFilters> }[] = [
    ...(filters.q ? [{ label: `«${filters.q}»`, off: { q: "" } }] : []),
    ...(filters.offers ? [{ label: "العروض", off: { offers: false } }] : []),
    ...(filters.ready ? [{ label: "جاهزة للإرسال", off: { ready: false } }] : []),
    ...(filters.bundles ? [{ label: "علب مجمّعة", off: { bundles: false } }] : []),
    ...(filters.max ? [{ label: `حتى ${formatDZD(filters.max)}`, off: { max: null } }] : []),
  ]
  const clear = () => onChange({ ...NO_FILTERS, category: filters.category, sort: filters.sort })
  const panel = <FilterPanel cards={cards} filters={filters} steps={steps} onChange={onChange} />

  return (
    <div className="flex flex-col gap-4">
      <SearchBox value={filters.q} onChange={(q) => onChange({ q })} />

      {categories.length > 1 && (
        <nav aria-label="الأقسام" className="-mx-4 md:-mx-6">
          <ul ref={showCurrent} className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 [scrollbar-width:none] md:px-6">
            <li className="shrink-0">
              {current ? (
                <Link href="/shop" className={chipClass(false, "whitespace-nowrap")}>
                  الكل
                </Link>
              ) : (
                <CategoryChip selected={!category} onClick={() => onChange({ category: null })}>
                  الكل
                </CategoryChip>
              )}
            </li>
            {categories.map((c) => (
              <li key={c.id} className="shrink-0">
                {current ? (
                  <Link
                    href={`/category/${c.code}`}
                    aria-current={c.code === current ? "page" : undefined}
                    className={chipClass(c.code === current, "whitespace-nowrap")}
                  >
                    {c.name}
                  </Link>
                ) : (
                  <CategoryChip selected={c === category} onClick={() => onChange({ category: c.code })}>
                    {c.name}
                  </CategoryChip>
                )}
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className={cn(filterable && "lg:grid lg:grid-cols-[15rem_1fr] lg:items-start lg:gap-8")}>
        {filterable && (
          <aside aria-label="تصفية المنتجات" className="sticky top-24 hidden rounded-xl border bg-card p-4 lg:block">
            {panel}
          </aside>
        )}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p role="status" className="text-sm text-muted-foreground">
              {found.length ? countProducts(found.length) : "لا نتائج"}
            </p>
            {filterable && (
              <Button
                type="button"
                variant="outline"
                aria-haspopup="dialog"
                className="border-input bg-card px-4 text-sm lg:hidden"
                onClick={() => setOpen(true)}
              >
                <SlidersHorizontal aria-hidden />
                تصفية
              </Button>
            )}
          </div>

          {active.length > 0 && (
            <ul aria-label="التصفية الحالية" className="flex flex-wrap items-center gap-2">
              {active.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    aria-label={`إزالة ${item.label}`}
                    className={chipClass(true)}
                    onClick={() => onChange(item.off)}
                  >
                    <bdi>{item.label}</bdi>
                    <X aria-hidden className="size-3.5" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
              {active.length > 1 && (
                <li>
                  <button type="button" className={textButton} onClick={clear}>
                    إزالة الكل
                  </button>
                </li>
              )}
            </ul>
          )}

          {found.length ? (
            <Results key={listKey} cards={found} wide={!filterable} />
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-pretty">لم نجد منتجاً يطابق اختياراتكِ.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className={outlineButton}
                  onClick={() => onChange(NO_FILTERS)}
                >
                  عرض كل المنتجات
                </Button>
                {photoRequests && (
                  <Button asChild variant="outline" className={outlineButton}>
                    <Link href="/order?photo=1">الطلب من صورة</Link>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {filterable && (
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          title="تصفية المنتجات"
          side="bottom"
          footer={
            <Button type="button" className={`${primaryButton} w-full`} onClick={() => setOpen(false)}>
              {found.length ? `عرض ${countProducts(found.length)}` : "لا نتائج"}
            </Button>
          }
        >
          {panel}
        </Drawer>
      )}
    </div>
  )
}

function CategoryChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={chipClass(selected, "whitespace-nowrap")}
      onClick={onClick}
    >
      {selected && <Check aria-hidden className="size-3.5" />}
      {children}
    </button>
  )
}

function Results({ cards, wide }: { cards: ProductCardData[]; wide: boolean }) {
  const [pages, setPages] = useState(1)
  const shown = cards.slice(0, pages * PAGE)
  return (
    <>
      <ul className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4", wide && "lg:grid-cols-4")}>
        {shown.map((card, index) => (
          <li key={card.code} className="min-w-0">
            <ProductCard card={card} eager={index < 2} />
          </li>
        ))}
      </ul>
      {shown.length < cards.length && (
        <Button
          type="button"
          variant="outline"
          className={`${outlineButton} self-center`}
          onClick={() => setPages(pages + 1)}
        >
          عرض المزيد
        </Button>
      )}
    </>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  // Non-null while she types; the address follows once she pauses.
  const [draft, setDraft] = useState<string | null>(null)
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => {
      latest.current(draft.trim())
      setDraft(null)
    }, 350)
    return () => clearTimeout(timer)
  }, [draft])

  return (
    <form role="search" data-shop-search className="relative" onSubmit={(event) => event.preventDefault()}>
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        strokeWidth={1.75}
      />
      <input
        type="search"
        aria-label="ابحثي عن منتج"
        placeholder="ابحثي عن منتج"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={80}
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value)}
        className={searchField}
      />
    </form>
  )
}

// The open category may sit outside the row on a phone: centre it, without moving the page.
function showCurrent(row: HTMLUListElement | null) {
  const current = row?.querySelector('[aria-current="page"]')
  if (!row || !current) return
  const [a, b] = [current.getBoundingClientRect(), row.getBoundingClientRect()]
  row.scrollLeft += a.x + a.width / 2 - (b.x + b.width / 2)
}

function FilterPanel({
  cards,
  filters,
  steps,
  onChange,
}: {
  cards: ProductCardData[]
  filters: ShopFilters
  steps: number[]
  onChange: (next: Partial<ShopFilters>) => void
}) {
  const toggles = [
    { key: "ready", label: "جاهزة للإرسال", exists: cards.some((c) => c.stock === "ready") },
    { key: "offers", label: "العروض", exists: cards.some((c) => c.offer) },
    { key: "bundles", label: "علب مجمّعة", exists: cards.some((c) => c.isBundle) },
  ] as const
  const shown = toggles.filter((toggle) => toggle.exists || filters[toggle.key])

  return (
    <div className="flex flex-col gap-6">
      <Choices
        title="الترتيب"
        options={[
          { label: "اختيارات المتجر", on: filters.sort === null, pick: () => onChange({ sort: null }) },
          ...Object.entries(SORTS).map(([key, label]) => ({
            label,
            on: filters.sort === key,
            pick: () => onChange({ sort: key as keyof typeof SORTS }),
          })),
        ]}
      />
      {shown.length > 0 && (
        <Choices
          title="عرض"
          options={shown.map((toggle) => ({
            label: toggle.label,
            on: filters[toggle.key],
            pick: () => onChange({ [toggle.key]: !filters[toggle.key] }),
          }))}
        />
      )}
      {steps.length > 0 && (
        <Choices
          title="السعر"
          options={[
            { label: "كل الأسعار", on: filters.max === null, pick: () => onChange({ max: null }) },
            ...steps.map((step) => ({
              label: `حتى ${formatDZD(step)}`,
              on: filters.max === step,
              pick: () => onChange({ max: step }),
            })),
          ]}
        />
      )}
    </div>
  )
}

function Choices({ title, options }: { title: string; options: { label: string; on: boolean; pick: () => void }[] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.on}
            className={chipClass(option.on)}
            onClick={option.pick}
          >
            {option.on && <Check aria-hidden className="size-3.5" />}
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
