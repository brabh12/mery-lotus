import "server-only"

import { createClient } from "@supabase/supabase-js"
import { cacheLife, cacheTag } from "next/cache"
import { connection } from "next/server"

import type { Database } from "@/lib/database.types"
import type { PublicCatalog } from "@/lib/rpc-types"

// Tag of the cached catalog. Admin actions that change what the order form shows (products,
// categories, settings, delivery, wilayas) expire it at once: see lib/admin/action.ts.
export const CATALOG_TAG = "public-catalog"

// get_public_catalog is open to anon and reads no session, so a plain anon client is enough.
// No cookies are read, which lets the cached copy below sit in the page's static shell.
async function readCatalog(): Promise<PublicCatalog> {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      // A paused or unreachable project must not hang a build or a page.
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
    }
  )
  const { data, error } = await supabase.rpc("get_public_catalog")
  if (error) throw error
  const catalog = data as unknown as PublicCatalog
  if (!catalog?.settings) throw new Error("get_public_catalog returned no settings row")
  return catalog
}

// For /order: prerendered into the page and served from the CDN, refreshed in the background
// at most every 5 minutes, and never older than an hour.
// A failed read returns null with a zero lifetime: Next then leaves it out of the prerender and
// reads it again on each request (the page shows a retry meanwhile), so an outage is never
// cached. If the database was unreachable during a build, /order keeps working per request;
// redeploy once it is back to get the prerendered page again.
// Prices shown here are a preview only: create_order prices everything again in the database.
export async function getCachedCatalog(): Promise<PublicCatalog | null> {
  "use cache"
  cacheTag(CATALOG_TAG)
  try {
    const catalog = await readCatalog()
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 })
    return catalog
  } catch (error) {
    // PostgrestError fields do not survive the dev overlay's serialisation: log them as text.
    const { code, message } = (error ?? {}) as { code?: string; message?: string }
    console.error(`get_public_catalog failed (not cached): ${code ?? ""} ${message ?? String(error)}`)
    cacheLife({ stale: 0, revalidate: 0, expire: 0 })
    return null
  }
}

// Fresh on every request (success page, workshop page, and /order's fallback).
// Returns null when the catalog cannot be read; the page shows a retry.
export async function getPublicCatalog(): Promise<PublicCatalog | null> {
  // Outside the try: during prerender this never resolves, and that must not be caught.
  await connection()
  try {
    return await readCatalog()
  } catch (error) {
    console.error("get_public_catalog failed", error)
    return null
  }
}
