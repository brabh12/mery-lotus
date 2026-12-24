// The state of an announcement, a discount or a coupon, in the words the owner reads.
import { CircleCheckBig, CircleStop, Clock, History, type LucideIcon } from "lucide-react"

export type OfferWindow = { is_active: boolean; starts_at: string; ends_at: string | null }
export type OfferState = "running" | "scheduled" | "stopped" | "ended"

export const OFFER_STATE: Record<
  OfferState,
  { label: string; icon: LucideIcon; tone: "success" | "accent" | "warning" | "neutral" }
> = {
  running: { label: "سارٍ", icon: CircleCheckBig, tone: "success" },
  scheduled: { label: "مجدول", icon: Clock, tone: "accent" },
  stopped: { label: "متوقف", icon: CircleStop, tone: "warning" },
  ended: { label: "منتهٍ", icon: History, tone: "neutral" },
}

export function offerState(offer: OfferWindow, now: number): OfferState {
  if (offer.ends_at && Date.parse(offer.ends_at) <= now) return "ended"
  if (!offer.is_active) return "stopped"
  return Date.parse(offer.starts_at) > now ? "scheduled" : "running"
}

const ORDER: OfferState[] = ["running", "scheduled", "stopped", "ended"]

// Running first, then scheduled, stopped and ended; the most recently started leads each group.
export function sortOffers<T extends OfferWindow>(offers: T[], now: number): (T & { state: OfferState })[] {
  return offers
    .map((offer) => ({ ...offer, state: offerState(offer, now) }))
    .sort(
      (a, b) =>
        ORDER.indexOf(a.state) - ORDER.indexOf(b.state) ||
        Date.parse(b.starts_at) - Date.parse(a.starts_at)
    )
}
