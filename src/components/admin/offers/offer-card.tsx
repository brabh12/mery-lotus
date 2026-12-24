"use client"

import { CirclePlay, CircleStop, Pencil } from "lucide-react"
import type { ReactNode } from "react"

import { StateBadge } from "@/components/admin/badge"
import { toastWithUndo } from "@/components/admin/forms/undo-toast"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { textButton } from "@/components/order/ui"
import { OFFER_STATE, type OfferState, type OfferWindow } from "@/lib/admin/offers/state"
import type { ActionResult } from "@/lib/admin/result"
import { formatDate } from "@/lib/format-date"

type Toggle = (input: { id: string; active: boolean }) => Promise<ActionResult<unknown>>

// One announcement, discount or code: its state in words, its dates and its actions.
export function OfferCard({
  offer,
  title,
  name,
  toggle,
  onEdit,
  actions,
  children,
}: {
  offer: OfferWindow & { id: string; state: OfferState }
  title: ReactNode
  name: string // completes the buttons for screen readers
  toggle: Toggle
  onEdit: () => void
  actions?: ReactNode
  children?: ReactNode
}) {
  const { run, pending } = useAdminAction()
  const { label, icon, tone } = OFFER_STATE[offer.state]
  const stopped = offer.state === "stopped"

  function setActive(active: boolean) {
    run(() => toggle({ id: offer.id, active }), {
      onSuccess: () =>
        active
          ? toastWithUndo("أُعيد التشغيل", () => toggle({ id: offer.id, active: false }), "أُوقف من جديد")
          : toastWithUndo("تم الإيقاف", () => toggle({ id: offer.id, active: true }), "أُعيد التشغيل"),
    })
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border bg-card p-4 pb-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StateBadge icon={icon} tone={tone}>
          {label}
        </StateBadge>
        <span className="text-sm text-muted-foreground">{period(offer)}</span>
      </div>
      <h2 className="text-lg font-semibold wrap-anywhere">{title}</h2>
      {children}
      <div className="-mx-2 flex flex-wrap items-center gap-x-1 border-t pt-2">
        {offer.state === "ended" ? null : (
          <button type="button" disabled={pending} className={textButton} onClick={() => setActive(stopped)}>
            {stopped ? (
              <CirclePlay aria-hidden className="size-4" strokeWidth={1.75} />
            ) : (
              <CircleStop aria-hidden className="size-4" strokeWidth={1.75} />
            )}
            {stopped ? "إعادة التشغيل" : "إيقاف الآن"}
            <span className="sr-only"> {name}</span>
          </button>
        )}
        <button type="button" className={textButton} onClick={onEdit}>
          <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
          تعديل
          <span className="sr-only"> {name}</span>
        </button>
        {actions}
      </div>
    </li>
  )
}

function period({ state, starts_at, ends_at }: OfferWindow & { state: OfferState }): string {
  const day = (instant: string) => formatDate(instant, "EEEE d MMMM")
  if (state === "scheduled") return `يبدأ ${formatDate(starts_at, "EEEE d MMMM، HH:mm")}`
  if (state === "ended") return `انتهى ${day(ends_at!)}`
  return ends_at ? `ينتهي ${day(ends_at)}` : "بلا نهاية"
}
