"use client"

import { Search, X } from "lucide-react"
import Form from "next/form"
import { useState } from "react"

import { container, iconButton, searchField } from "@/components/store/ui"

function SearchForm({ autoFocus = false, onSubmit }: { autoFocus?: boolean; onSubmit?: () => void }) {
  return (
    <Form action="/shop" role="search" onSubmit={onSubmit} className="relative flex-1">
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        strokeWidth={1.75}
      />
      <input
        type="search"
        name="q"
        aria-label="ابحثي عن منتج"
        placeholder="ابحثي عن منتج"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={80}
        autoFocus={autoFocus}
        className={searchField}
      />
    </Form>
  )
}

export function DesktopSearch() {
  return (
    // The shop pages have their own live search field: one is enough.
    <div className="hidden w-80 lg:flex in-[body:has([data-shop-search])]:invisible">
      <SearchForm />
    </div>
  )
}

// Phones: the icon opens a field across the header.
export function PhoneSearch() {
  const [open, setOpen] = useState(false)
  return (
    <div className="lg:hidden" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button type="button" aria-label="البحث" aria-expanded={open} className={iconButton} onClick={() => setOpen(true)}>
        <Search aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      {open && (
        <div className="absolute inset-0 bg-card">
          <div className={`${container} flex h-full items-center gap-1 pe-2 md:pe-4`}>
            <SearchForm autoFocus onSubmit={() => setOpen(false)} />
            <button type="button" aria-label="إغلاق البحث" className={iconButton} onClick={() => setOpen(false)}>
              <X aria-hidden className="size-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
