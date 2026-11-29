"use client"

import { useEffect } from "react"

// The worker is built by scripts/build-sw.mjs (runs before `npm run build`).
export function ServiceWorkerRegistration() {
  useEffect(() => {
    // Not in development: cached chunks would fight hot reloading.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return

    navigator.serviceWorker
      .register("/admin-sw.js", { scope: "/admin", updateViaCache: "none" })
      .catch((error: unknown) => console.error("Service worker registration failed", error))
  }, [])

  return null
}
