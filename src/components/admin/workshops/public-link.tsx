"use client"

import { Copy, ExternalLink, TriangleAlert } from "lucide-react"
import { useSyncExternalStore } from "react"
import { toast } from "sonner"

import { setWorkshopPublic } from "@/app/admin/workshops/actions"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const noSubscription = () => () => {}

// The online booking switch and the address she puts in an Instagram story.
export function PublicLink({
  id,
  enabled,
  closedReason,
}: {
  id: string
  enabled: boolean
  closedReason: string | null // why the page refuses bookings although the switch is on
}) {
  const path = `/atelier/${id}`
  // The site's address is only known in the browser.
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => ""
  )

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${origin}${path}`)
      toast.success("نُسخ الرابط")
    } catch {
      toast.error("تعذّر النسخ. اضغطي مطوّلاً على الرابط لنسخه.")
    }
  }

  return (
    <section aria-labelledby="public-link-title" className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="public-link-title" className="text-lg font-semibold">
          الحجز عبر الرابط
        </h2>
        <ActiveToggle
          checked={enabled}
          label="الحجز عبر الرابط"
          text={(on) => (on ? "مفعّل" : "متوقف")}
          action={(active) => setWorkshopPublic({ id, active })}
          success={(on) => (on ? "فُتح الحجز عبر الرابط" : "أُوقف الحجز عبر الرابط")}
        />
      </div>

      {enabled ? (
        <>
          {closedReason ? (
            <p className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
              <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
              {closedReason}
            </p>
          ) : null}
          <p dir="ltr" className="rounded-lg bg-muted p-3 text-sm wrap-anywhere select-all">
            {origin}
            {path}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className={cn(outlineButton, "gap-2")} onClick={copy}>
              <Copy aria-hidden className="size-5" strokeWidth={1.75} />
              نسخ الرابط
            </Button>
            <Button asChild variant="outline" className={cn(outlineButton, "gap-2")}>
              <a href={path} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden className="size-5 rtl:-scale-x-100" strokeWidth={1.75} />
                فتح الصفحة
              </a>
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          فعّليه لتحصلي على رابط تحجز منه الزبونات مقاعدهن.
        </p>
      )}
    </section>
  )
}
