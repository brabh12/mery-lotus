import "server-only"

import { createClient } from "@supabase/supabase-js"
import { cacheLife, cacheTag } from "next/cache"
import { connection } from "next/server"

import type { Database } from "@/lib/database.types"
import type { PublicCatalog } from "@/lib/rpc-types"

// Tag of the cached catalog and of everything the store pages show. Admin actions that change it
// (products, categories, offers, announcements, reviews, settings, delivery, wilayas) expire it
// at once: see lib/admin/action.ts.
export const CATALOG_TAG = "public-catalog"

// The public RPCs are open to anon and read no session, so a plain anon client is enough.
// No cookies are read, which lets the cached copies sit in the pages' static shells.
export function publicClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      // A paused or unreachable project must not hang a build or a page.
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
    }
  )
}

async function readCatalog(): Promise<PublicCatalog> {
  const { data, error } = await publicClient().rpc("get_public_catalog")
  if (error) throw error
  const catalog = data as unknown as PublicCatalog
  if (!catalog?.settings) throw new Error("get_public_catalog returned no settings row")
  return catalog
}

export function logReadError(name: string, error: unknown) {
  // PostgrestError fields do not survive the dev overlay's serialisation: log them as text.
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  console.error(`${name} failed: ${code ?? ""} ${message ?? String(error)}`)
}

const MAX_AGE = 3600

// Seconds the copy may be shown: an hour, or less when an offer or announcement ends or a
// promotion starts sooner, so a wrong price does not stay on a page. Below 5 minutes Next would
// stop prerendering.
function maxAge(catalog: PublicCatalog, now: number): number {
  const changes = [
    catalog.next_promotion_at,
    ...catalog.announcements.map((a) => a.ends_at),
    ...catalog.products.map((p) => p.promotion?.ends_at),
  ]
    .map((at) => (at ? (Date.parse(at) - now) / 1000 : Infinity))
    .filter((seconds) => seconds > 0)
  return Math.max(301, Math.min(MAX_AGE, Math.ceil(Math.min(...changes))))
}

// `read_at` is the clock of the copy (ms): cached pages may not read the time themselves.
export type CachedCatalog = PublicCatalog & { read_at: number }

// For the store and /order: prerendered into the pages and served from the CDN, refreshed in the
// background at most every 5 minutes, and never older than an hour.
// A failed read returns null and is not kept:
// - while serving, with a zero lifetime: the store pages (`ensureStatic`) then keep their last
//   good copy, and /order reads again on each request;
// - during a build and in development, where there is no last good copy, with the shortest lifetime
//   a prerender accepts: the page shows a retry, and the next visit reads again.
// Prices shown from this are a preview only: create_order prices everything again.
export async function getCachedCatalog(): Promise<CachedCatalog | null> {
  "use cache"
  cacheTag(CATALOG_TAG)
  try {
    const catalog = await readCatalog()
    // Always sent since the storefront migration: without it no product has a code or a page.
    if (!catalog.announcements) throw new Error("the database is missing supabase/migrations/20261224120000_storefront.sql")
    const now = Date.now()
    // `stale` below 5 minutes would leave the pages out of the prefetched shells.
    cacheLife({ stale: 300, revalidate: 300, expire: maxAge(catalog, now) })
    return { ...catalog, read_at: now }
  } catch (error) {
    logReadError("get_public_catalog", error)
    const noCopy =
      process.env.NEXT_PHASE === "phase-production-build" || process.env.NODE_ENV === "development"
    cacheLife(noCopy ? { stale: 300, revalidate: 1, expire: 301 } : { stale: 0, revalidate: 0, expire: 0 })
    return null
  }
}

// Fresh on every request (success page, workshop page, and after a refused order).
// Returns null when the catalog cannot be read; the page shows a retry.
export async function getPublicCatalog(): Promise<CachedCatalog | null> {
  // Outside the try: during prerender this never resolves, and that must not be caught.
  await connection()
  try {
    return { ...(await readCatalog()), read_at: Date.now() }
  } catch (error) {
    console.error("get_public_catalog failed", error)
    return null
  }
}
