// Shared protection for the public forms (/order and /atelier): client IP and rate limits.
// With the honeypot in each form and the database checks, this is the whole anti-abuse pipeline
// (no captcha, by the owner's decision: see docs/NOTES.md, task 12).
import "server-only"

import { createHash, createHmac } from "node:crypto"
import { headers } from "next/headers"

import { createAdminClient } from "@/lib/supabase/admin"

export async function clientIp(): Promise<string> {
  const list = await headers()
  // Vercel sets both; the first x-forwarded-for entry is the client.
  return (
    list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  )
}

// IP addresses are personal data: only a keyed hash reaches the rate_limits table. A plain
// SHA-256 of an IPv4 address can be reversed by trying all 2^32 of them; the HMAC key (a server
// secret that never leaves the server) prevents that. Rows expire within a day.
export function ipRateKey(scope: string, ip: string): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const digest = key
    ? createHmac("sha256", key).update(ip).digest("hex")
    : createHash("sha256").update(ip).digest("hex")
  return `${scope}:ip:${digest}`
}

// A key holds one fixed window, so each window needs its own key.
export type RateLimit = { key: string; max: number; window: "1 hour" | "24 hours" }

// Counts one hit on each limit in order and stops at the first refusal, so put the IP limits
// before the phone one: a blocked address must not use up somebody else's phone quota.
// Throws if the database cannot answer (fail closed).
export async function allowAll(limits: RateLimit[]): Promise<boolean> {
  const admin = createAdminClient()
  for (const { key, max, window } of limits) {
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key,
      p_max: max,
      p_window: window,
    })
    if (error) throw error
    if (data !== true) return false
  }
  return true
}

export async function allowHourly(key: string, max: number): Promise<boolean> {
  return allowAll([{ key, max, window: "1 hour" }])
}
