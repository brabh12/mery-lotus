"use client"

import { useId, useOptimistic, useTransition } from "react"
import { toast } from "sonner"

import { Switch } from "@/components/ui/switch"
import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import type { ActionResult } from "@/lib/admin/result"
import { cn } from "@/lib/utils"

// A switch that saves at once. It flips immediately and flips back if saving fails.
// `label` names it for screen readers; `text` is shown beside it.
export function ActiveToggle({
  checked,
  label,
  text,
  action,
  success,
  className,
}: {
  checked: boolean
  label: string
  text?: (checked: boolean) => string
  action: (next: boolean) => Promise<ActionResult<unknown>>
  success?: (next: boolean) => string
  className?: string
}) {
  const id = useId()
  const [shown, setShown] = useOptimistic(checked)
  const [, startTransition] = useTransition()

  function change(next: boolean) {
    startTransition(async () => {
      setShown(next)
      const result = await action(next).catch(() => ({
        ok: false as const,
        error: ADMIN_MESSAGES.unavailable,
      }))
      if (!result.ok) toast.error(result.error)
      else if (success) toast.success(success(next))
    })
  }

  return (
    <label
      htmlFor={id}
      className={cn("flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2", className)}
    >
      {text ? <span className="text-sm text-muted-foreground">{text(shown)}</span> : null}
      <Switch id={id} aria-label={label} checked={shown} onCheckedChange={change} />
    </label>
  )
}
