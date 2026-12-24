"use client"

import { X } from "lucide-react"
import { useEffect, useRef, type ReactNode } from "react"

import { cn } from "@/lib/utils"

const SIDES = {
  start:
    "inset-y-0 start-0 end-auto h-dvh w-[min(20rem,86vw)] rtl:translate-x-full rtl:open:translate-x-0 rtl:starting:open:translate-x-full ltr:-translate-x-full ltr:open:translate-x-0",
  bottom:
    "inset-x-0 top-auto bottom-0 mx-auto max-h-[92dvh] w-full max-w-lg translate-y-full rounded-t-[20px] open:translate-y-0 starting:open:translate-y-full",
}

// A sheet on the browser's own <dialog>: focus trap, Escape, inert page and focus return come
// with it, so every store page is spared the dialog library.
export function Drawer({
  open,
  onClose,
  title,
  side,
  footer,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  side: keyof typeof SIDES
  footer?: ReactNode
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (open && !element?.open) element?.showModal()
    if (!open && element?.open) element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        // A tap on the backdrop, or a link that leaves the page.
        const target = event.target as HTMLElement
        if (target === dialog.current || target.closest("a")) onClose()
      }}
      className={cn(
        "fixed m-0 max-h-none max-w-none flex-col bg-popover text-popover-foreground opacity-0 shadow-overlay transition-[translate,opacity,display,overlay] transition-discrete duration-(--duration-slow) ease-out open:flex open:opacity-100 starting:open:opacity-0",
        "backdrop:bg-foreground/40",
        SIDES[side]
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b py-2 ps-4 pe-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="flex size-11 items-center justify-center rounded-lg transition-colors hover:bg-accent focus-visible:-outline-offset-2"
        >
          <X aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      {footer && <div className="shrink-0 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div>}
    </dialog>
  )
}
