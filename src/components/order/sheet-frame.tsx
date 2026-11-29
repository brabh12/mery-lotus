"use client"

import { X } from "lucide-react"
import { useRef, type ReactNode } from "react"

import { focusRing } from "@/components/order/ui"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

// Bottom sheet for the public form: fixed title row with an Arabic close button, scrolling
// body, optional fixed footer.
export function SheetFrame({
  open,
  onClose,
  title,
  description,
  footer,
  full = false,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: string
  footer?: ReactNode
  full?: boolean
  children: ReactNode
}) {
  // Sheets are opened from state, so Radix has no trigger to give the focus back to.
  const opener = useRef<HTMLElement | null>(null)

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        {...(description ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={(event) => {
          // Still the element that opened the sheet at this moment.
          opener.current = document.activeElement as HTMLElement | null
          // Focus the panel, not the first field: no keyboard until the customer asks.
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
        onCloseAutoFocus={(event) => {
          if (!opener.current?.isConnected) return
          event.preventDefault()
          opener.current.focus({ preventScroll: true })
        }}
        className={cn(
          "mx-auto max-h-[92dvh] max-w-lg gap-0 rounded-t-[20px] text-base shadow-overlay outline-none",
          full && "data-[side=bottom]:h-[92dvh]"
        )}
      >
        <div className="flex items-start gap-3 border-b px-4 py-3">
          <div className="min-w-0 flex-1 self-center">
            <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose
            className={`flex size-11 shrink-0 items-center justify-center rounded-lg outline-none hover:bg-accent ${focusRing}`}
          >
            <X aria-hidden className="size-5" />
            <span className="sr-only">إغلاق</span>
          </SheetClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
        {footer && (
          <div className="border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div>
        )}
      </SheetContent>
    </Sheet>
  )
}
