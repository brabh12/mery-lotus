import { NextResponse } from "next/server"

import { cronAuthorized, NO_STORE } from "@/lib/cron"
import { createAdminClient } from "@/lib/supabase/admin"

// Keep-alive (BRIEF §6): a daily Vercel Cron call runs one cheap query, so a free Supabase
// project is never paused for inactivity. Also a quick check that the server reaches the
// database with its service key. Answers only { ok }.
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE })
  }

  try {
    const { data, error } = await createAdminClient().from("settings").select("id").limit(1)
    if (error) throw error
    if (!data.length) throw new Error("settings row missing: apply the migrations and supabase/seed.sql")
  } catch (error) {
    console.error("health check failed", error)
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE })
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
