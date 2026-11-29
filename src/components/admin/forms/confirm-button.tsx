"use client"

import type { LucideIcon } from "lucide-react"
import { useLayoutEffect, useState, type ComponentProps, type ReactNode } from "react"

import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { focusRing } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { ActionResult } from "@/lib/admin/result"

// A button whose action runs only after a confirmation. The dialog stays open while it runs.
export function ConfirmButton<T>({
  title,
  description,
  confirmLabel = "حذف",
  confirmIcon,
  destructive = true,
  action,
  success,
  onSuccess,
  children,
  ...trigger
}: {
  title: string
  description: ReactNode
  confirmLabel?: string
  confirmIcon?: LucideIcon // the icon of the verb; a bin when destructive and none is given
  destructive?: boolean
  action: () => Promise<ActionResult<T>>
  success?: string
  onSuccess?: (data: T) => void
  children: ReactNode
} & Omit<ComponentProps<typeof Button>, "title" | "onClick">) {
  const [open, setOpen] = useState(false)
  const { run, pending } = useAdminAction()
  useLayoutEffect(() => () => setOpen(false), [])

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      icon={confirmIcon}
      destructive={destructive}
      pending={pending}
      trigger={
        <Button type="button" variant="ghost" {...trigger}>
          {children}
        </Button>
      }
      onConfirm={() =>
        run(action, {
          success,
          onSuccess: (data) => {
            setOpen(false)
            onSuccess?.(data)
          },
          onFailure: () => setOpen(false),
        })
      }
    />
  )
}

// The usual trigger look: brick text, never a filled button next to the primary one.
export const dangerTrigger = `h-12 gap-2 px-3 text-destructive hover:bg-destructive-soft hover:text-destructive-soft-foreground ${focusRing}`
