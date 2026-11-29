// Service worker of the installed admin (scope /admin). Bundled to public/admin-sw.js by
// scripts/build-sw.mjs.
//
// Privacy rule: pages, Server Action replies and Supabase responses are never stored. They hold
// customer and money data. Only build assets and the offline page are cached.
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist"

declare const __OFFLINE_REVISION__: string

const OFFLINE_URL = "/admin-offline.html"

const serwist = new Serwist({
  precacheEntries: [{ url: OFFLINE_URL, revision: __OFFLINE_REVISION__ }],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
    {
      // Build output has a content hash in its name, so a cached copy never goes stale.
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "ml-static",
        plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 })],
      }),
    },
  ],
  fallbacks: {
    entries: [{ url: OFFLINE_URL, matcher: ({ request }) => request.mode === "navigate" }],
  },
})

serwist.addEventListeners()
