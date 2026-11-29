"use client"

import { LoaderCircle } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

import { destructiveButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Keeps its width while sending, shows what is happening and cannot be pressed twice.
export function SubmitButton({
  pending,
  children,
  pendingLabel = "جارٍ الحفظ…",
  destructive = false,
  className,
  disabled,
  ...props
}: ComponentProps<typeof Button> & {
  pending: boolean
  pendingLabel?: string
  destructive?: boolean
}) {
  return (
    <Button
      type="submit"
      {...props}
      disabled={pending || disabled}
      aria-busy={pending}
      className={cn(destructive ? destructiveButton : primaryButton, "gap-2", className)}
    >
      {pending ? (
        <>
          <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  )
}

// Save button of a long screen, held above the bottom tab bar. Put it last inside a wrapper
// with SAVE_BAR_SPACE so focused fields scroll clear of it.
export const SAVE_BAR_SPACE = "[&_:is(input,textarea,select,button)]:scroll-mb-24"

export function SaveBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="save-bar"
      className="sticky bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))] z-20 -mx-4 mt-6 flex gap-2 border-t bg-background px-4 py-3 md:-mx-6 md:px-6 lg:bottom-0 lg:mx-0 lg:px-0"
    >
      {children}
    </div>
  )
}
