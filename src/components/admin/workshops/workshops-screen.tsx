"use client"

import { Check, Plus } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useLayoutEffect, useRef, useState } from "react"

import { EmptyState } from "@/components/admin/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { WorkshopCard } from "@/components/admin/workshops/workshop-card"
import { WorkshopSheet } from "@/components/admin/workshops/workshop-sheet"
import { chipClass } from "@/components/chip"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { Workshop, WorkshopTab } from "@/lib/workshops/queries"
import { cn } from "@/lib/utils"

const TABS: { tab: WorkshopTab; label: string; href: string }[] = [
  { tab: "upcoming", label: "القادمة", href: "/admin/workshops" },
  { tab: "past", label: "السابقة", href: "/admin/workshops?when=past" },
]

export function WorkshopsScreen({
  workshops,
  tab,
  truncated,
  initialNew,
}: {
  workshops: Workshop[]
  tab: WorkshopTab
  truncated: boolean
  initialNew: boolean // the "+" sheet's route: the add form opens at once
}) {
  const router = useRouter()
  const [adding, setAdding] = useState(initialNew)

  // Set while the screen moves to a saved workshop, so closing the sheet does not override that.
  const leaving = useRef(false)
  // Runs again when Next shows this preserved page: the "+" address opens the form every time.
  useLayoutEffect(() => {
    leaving.current = false
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialNew) setAdding(true)
  }, [initialNew])

  // Opened from "+", the add form has its own address: leaving it returns to the list.
  function closeSheet() {
    setAdding(false)
    if (initialNew && !leaving.current) router.replace("/admin/workshops")
  }

  function open(id: string) {
    leaving.current = true
    setAdding(false)
    const href = `/admin/workshops/${id}`
    if (initialNew) router.replace(href)
    else router.push(href)
  }

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setAdding(true)}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      ورشة جديدة
    </Button>
  )

  return (
    <div className="max-w-2xl">
      <PageHeader title="الورشات" back={{ href: "/admin/more", label: "المزيد" }} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="موعد الورشات">
          <ul className="flex gap-2">
            {TABS.map((option) => {
              const current = option.tab === tab
              return (
                <li key={option.tab}>
                  <Link
                    href={option.href}
                    aria-current={current ? "page" : undefined}
                    className={chipClass(current)}
                  >
                    {current ? <Check aria-hidden className="size-4" strokeWidth={1.75} /> : null}
                    {option.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        {/* The empty state carries its own button: one primary action per screen. */}
        {workshops.length > 0 ? addButton : null}
      </div>

      {workshops.length === 0 ? (
        tab === "upcoming" ? (
          <EmptyState
            title="لا ورشات قادمة"
            description="أضيفي موعداً بعدد مقاعده وسعر المقعد، ثم سجّلي الحجوزات والدفعات."
            action={addButton}
          />
        ) : (
          <EmptyState
            title="لا ورشات سابقة"
            description="تنتقل الورشة إلى هنا بعد يوم انعقادها."
            action={addButton}
          />
        )
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {workshops.map((workshop) => (
              <WorkshopCard key={workshop.id} workshop={workshop} />
            ))}
          </ul>
          {truncated ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              تظهر هنا أقرب <bdi dir="ltr">{workshops.length}</bdi> ورشة فقط.
            </p>
          ) : null}
        </>
      )}

      {adding ? <WorkshopSheet workshop={null} onClose={closeSheet} onSaved={open} /> : null}
    </div>
  )
}
