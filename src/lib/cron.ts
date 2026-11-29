import "server-only"

import { timingSafeEqual } from "node:crypto"

// Scheduled jobs (vercel.json "crons"). Vercel calls each path with
// `Authorization: Bearer <CRON_SECRET>` when the CRON_SECRET environment variable is set.
// Without a configured secret every call is refused, so the jobs are never open to the public.
export function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || secret === "TODO_CLIENT" || secret.length < 16) return false

  const given = Buffer.from(request.headers.get("authorization") ?? "")
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export const NO_STORE = { "Cache-Control": "no-store" } as const
