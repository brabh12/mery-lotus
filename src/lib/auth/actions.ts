"use server"

import { allowHourly, clientIp, ipRateKey } from "@/lib/anti-abuse"
import { AUTH_MESSAGES, signInErrorMessage } from "@/lib/auth/messages"
import { loginSchema } from "@/lib/auth/schema"
import { createClient } from "@/lib/supabase/server"

// These two actions are the only ones open to people who are not admins: signing in is public,
// and a signed-in non-admin must be able to sign out. Every other admin action starts with
// requireAdmin() from "@/lib/auth/admin".

const LOGINS_PER_IP = 20

export type AuthActionResult = { ok: true } | { ok: false; error: string }

// The caller then opens /admin, where the guard decides between the shell and access denied.
export async function signInAction(input: unknown): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: AUTH_MESSAGES.invalidCredentials }

  // Supabase's own sign-in limit sees the server's address, not the visitor's: limit per visitor here.
  try {
    if (!(await allowHourly(ipRateKey("login", await clientIp()), LOGINS_PER_IP))) {
      return { ok: false, error: AUTH_MESSAGES.tooManyAttempts }
    }
  } catch (error) {
    console.error("login rate limit unavailable", error)
    return { ok: false, error: AUTH_MESSAGES.unavailable }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  return error ? { ok: false, error: signInErrorMessage(error) } : { ok: true }
}

export async function signOutAction(): Promise<AuthActionResult> {
  const supabase = await createClient()
  // "local" ends this device's session only; other phones and computers stay signed in.
  const { error } = await supabase.auth.signOut({ scope: "local" })

  return error ? { ok: false, error: AUTH_MESSAGES.unavailable } : { ok: true }
}
