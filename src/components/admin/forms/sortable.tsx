"use client"

import { ArrowDown, ArrowUp, ArrowUpDown, Check } from "lucide-react"
import { useOptimistic, useState, useTransition } from "react"
import { toast } from "sonner"

import { focusRing, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import type { ActionResult } from "@/lib/admin/result"
import { cn } from "@/lib/utils"

// Reordering with up / down buttons (no dragging). The list moves at once, is saved, and goes
// back if saving fails. Render <p role="status">{announcement}</p> once per list.
export function useReorder<T extends { id: string }>(
  items: T[],
  save: (ids: string[]) => Promise<ActionResult<unknown>>
) {
  const [ordered, setOrdered] = useOptimistic(items)
  const [announcement, setAnnouncement] = useState("")
  const [, startTransition] = useTransition()

  function move(index: number, step: -1 | 1, name: string) {
    const target = index + step
    if (target < 0 || target >= ordered.length) return
    const next = [...ordered]
    ;[next[index], next[target]] = [next[target], next[index]]

    startTransition(async () => {
      setOrdered(next)
      setAnnouncement(`${name}: الموضع ${target + 1} من ${next.length}`)
      const result = await save(next.map((item) => item.id)).catch(() => ({
        ok: false as const,
        error: ADMIN_MESSAGES.unavailable,
      }))
      if (!result.ok) toast.error(result.error)
    })
  }

  return { ordered, move, announcement }
}

export function MoveButtons({
  name,
  index,
  count,
  onMove,
  className,
}: {
  name: string
  index: number
  count: number
  onMove: (step: -1 | 1) => void
  className?: string
}) {
  const button = cn("size-11 border-input bg-card hover:bg-accent aria-disabled:opacity-40", focusRing)
  return (
    <div className={cn("flex shrink-0 gap-2", className)}>
      {/* aria-disabled, not disabled: focus stays on the button when a row reaches an end. */}
      <Button type="button" variant="outline" size="icon" className={button} aria-label={`رفع ${name}`} aria-disabled={index === 0} onClick={() => onMove(-1)}>
        <ArrowUp className="size-5" strokeWidth={1.75} aria-hidden />
      </Button>
      <Button type="button" variant="outline" size="icon" className={button} aria-label={`إنزال ${name}`} aria-disabled={index === count - 1} onClick={() => onMove(1)}>
        <ArrowDown className="size-5" strokeWidth={1.75} aria-hidden />
      </Button>
    </div>
  )
}

export function ReorderModeButton({ active, onChange }: { active: boolean; onChange: (next: boolean) => void }) {
  const Icon = active ? Check : ArrowUpDown
  return (
    <Button type="button" variant="outline" aria-pressed={active} className={cn(outlineButton, "gap-2")} onClick={() => onChange(!active)}>
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      {active ? "إنهاء الترتيب" : "ترتيب"}
    </Button>
  )
}
