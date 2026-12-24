import { useSyncExternalStore } from "react"

const MINUTE = 60_000

function everyMinute(tick: () => void) {
  const timer = setInterval(tick, MINUTE / 4)
  return () => clearInterval(timer)
}

// The current minute, so prices follow a promotion that ends while the page is open. 0 on the
// server and during hydration: prerendered pages cannot read the clock, and with 0 every
// promotion the catalog sent counts as running.
export function useNow(): number {
  return useSyncExternalStore(
    everyMinute,
    () => Math.floor(Date.now() / MINUTE) * MINUTE,
    () => 0
  )
}
