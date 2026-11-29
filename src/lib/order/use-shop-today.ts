import { useSyncExternalStore } from "react"

import { addDays } from "@/lib/order/pricing"

// "YYYY-MM-DD" in the shop zone, without date-fns (kept out of the order form's first chunk).
const shopDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Algiers",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const noSubscription = () => () => {}

// The /order page is served from a cache that is at most an hour old (lib/catalog.ts), so
// around midnight the server's "today" can be yesterday. The phone's date wins only when it is
// exactly the next day: a phone with a wrong clock cannot move the date anywhere else.
// The database checks dates again when the order is sent.
export function useShopToday(serverToday: string): string {
  return useSyncExternalStore(
    noSubscription,
    () => {
      const phone = shopDate.format(new Date())
      return phone === addDays(serverToday, 1) ? phone : serverToday
    },
    () => serverToday
  )
}
