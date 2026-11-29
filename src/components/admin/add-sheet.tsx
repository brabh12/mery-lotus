"use client"

import { X } from "lucide-react"
import Link from "next/link"
import { useState, type ReactElement } from "react"

import { ADD_ACTIONS } from "@/components/admin/nav-items"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

// The "+" button's sheet. `trigger` is the button itself (tab bar circle or sidebar button).
// It remembers the page it was opened on, so any navigation (including "back") closes it.
export function AddSheet({ pathname, trigger }: { pathname: string | null; trigger: ReactElement }) {
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const open = openedOn !== null && openedOn === (pathname ?? "")

  return (
    <Sheet open={open} onOpenChange={(next) => setOpenedOn(next ? (pathname ?? "") : null)}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[85dvh] w-full max-w-lg gap-2 overflow-y-auto rounded-t-[1.25rem] px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-overlay duration-(--duration-slow) ease-out data-[side=bottom]:border-t-0 lg:rounded-[1.25rem] lg:data-[side=bottom]:bottom-6"
      >
        <div className="flex items-center justify-between gap-3 ps-3">
          <SheetTitle className="text-lg font-semibold">إضافة</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="إغلاق" className="hover:bg-accent">
              <X className="size-5" strokeWidth={1.75} />
            </Button>
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">اختاري ما تريدين إضافته</SheetDescription>
        <ul className="flex flex-col gap-1">
          {ADD_ACTIONS.map(({ href, label, hint, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpenedOn(null)}
                className="flex min-h-16 items-center gap-4 rounded-xl px-3 py-2 transition-colors hover:bg-accent active:bg-accent"
              >
                <Icon className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                <span className="flex flex-col">
                  <span className="text-base font-medium">{label}</span>
                  <span className="text-sm text-muted-foreground">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}
