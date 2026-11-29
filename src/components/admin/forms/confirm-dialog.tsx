"use client"

// A question that must be answered before something changes. Plain dimmed scrim (no blur).
// The one confirmation dialog of the admin.
import { LoaderCircle, Trash2, type LucideIcon } from "lucide-react"
import { AlertDialog } from "radix-ui"
import type { ReactNode } from "react"

import { destructiveButton, outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  icon: Icon = destructive ? Trash2 : undefined,
  pending = false,
  trigger,
  onOpenChange,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  destructive?: boolean
  icon?: LucideIcon
  pending?: boolean // keeps the dialog open and locked while the action runs
  trigger?: ReactNode // an element that opens the dialog and gets the focus back
  onOpenChange?: (open: boolean) => void
  onConfirm: () => void
  onCancel?: () => void
}) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        onOpenChange?.(next)
        if (!next) onCancel?.()
      }}
    >
      {trigger && <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>}
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-foreground/40 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        {/* Centred by the flex parent: no direction-dependent translate. */}
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <AlertDialog.Content className="pointer-events-auto flex max-h-full w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-2xl bg-popover p-5 text-popover-foreground shadow-overlay duration-(--duration-base) outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0">
            <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
            <AlertDialog.Description className="text-pretty text-muted-foreground">
              {description}
            </AlertDialog.Description>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                disabled={pending}
                aria-busy={pending}
                className={cn(destructive ? destructiveButton : primaryButton, "gap-2")}
                onClick={onConfirm}
              >
                {pending ? (
                  <LoaderCircle aria-hidden className="size-5 animate-spin" strokeWidth={1.75} />
                ) : (
                  Icon && <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                )}
                {confirmLabel}
              </Button>
              <AlertDialog.Cancel asChild>
                <Button type="button" variant="outline" disabled={pending} className={outlineButton}>
                  رجوع
                </Button>
              </AlertDialog.Cancel>
            </div>
          </AlertDialog.Content>
        </div>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
