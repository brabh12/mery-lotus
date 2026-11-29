import { NextResponse } from "next/server"

import { cronAuthorized, NO_STORE } from "@/lib/cron"
import { createAdminClient } from "@/lib/supabase/admin"

// Weekly job (vercel.json): deletes uploaded files that no row points to any more — an upload
// that was signed but never recorded, the files of a deleted order or product, an old logo or
// receipt whose removal failed. public.storage_orphans() decides what is an orphan (known
// folders only, older than two days, so an upload still in progress is never touched).
// Files are removed through the Storage API, which also deletes the stored object.
//
//   GET /api/cron/cleanup-uploads          delete up to 500 orphans
//   GET /api/cron/cleanup-uploads?dry=1    list them only
const MIN_AGE = "2 days"
const LIMIT = 500
const BATCH = 100

export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE })
  }
  const dryRun = new URL(request.url).searchParams.get("dry") === "1"

  let admin: ReturnType<typeof createAdminClient>
  let data: { bucket_id: string; name: string; created_at: string }[]
  try {
    admin = createAdminClient()
    const result = await admin.rpc("storage_orphans", { p_min_age: MIN_AGE, p_limit: LIMIT })
    if (result.error) throw result.error
    data = result.data
  } catch (error) {
    console.error("storage_orphans failed", error)
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE })
  }

  const byBucket = new Map<string, string[]>()
  for (const file of data) byBucket.set(file.bucket_id, [...(byBucket.get(file.bucket_id) ?? []), file.name])

  if (dryRun) {
    return NextResponse.json(
      { ok: true, dryRun, found: data.length, files: data.map((f) => `${f.bucket_id}/${f.name}`) },
      { headers: NO_STORE }
    )
  }

  let removed = 0
  let failed = 0
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += BATCH) {
      const batch = paths.slice(i, i + BATCH)
      const result = await admin.storage.from(bucket).remove(batch)
      if (result.error) {
        failed += batch.length
        console.error(`cleanup: could not remove from ${bucket}`, result.error.message)
      } else {
        removed += result.data.length
      }
    }
  }

  console.log(`cleanup-uploads: ${data.length} orphans, ${removed} removed, ${failed} failed`)
  return NextResponse.json(
    { ok: failed === 0, found: data.length, removed, failed, more: data.length === LIMIT },
    { status: failed ? 207 : 200, headers: NO_STORE }
  )
}
