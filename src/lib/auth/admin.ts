import "server-only"

import { isAuthRetryableFetchError } from "@supabase/supabase-js"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { cache } from "react"

import { ACCESS_DENIED_PATH, LOGIN_PATH } from "@/lib/auth/paths"
import { createClient } from "@/lib/supabase/server"

// The one place that decides who is an admin. RLS enforces the same rule in the database;
// this check decides what the app renders and which actions run.

type ServerClient = Awaited<ReturnType<typeof createClient>>

export type AdminSession =
  | { status: "anonymous" }
  | { status: "forbidden"; email: string | null }
  | { status: "unavailable" } // Supabase could not answer: fail closed, offer a retry
  | { status: "admin"; userId: string; email: string | null; supabase: ServerClient }

// cache() shares one lookup between the layout, the page and nested components of a request.
export const getAdminSession = cache(async (): Promise<AdminSession> => {
  // Request time only: Supabase reads the clock, which Next rejects while it prerenders
  // (including the background prerenders made for link prefetching).
  await connection()
  const supabase = await createClient()

  // getUser() validates the token with Supabase Auth; getSession() would trust the cookie.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (!user) {
    const outage =
      userError &&
      (isAuthRetryableFetchError(userError) ||
        userError.status === 429 ||
        (userError.status ?? 0) >= 500)
    return outage ? { status: "unavailable" } : { status: "anonymous" }
  }

  const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin")
  if (rpcError) {
    console.error("is_admin() failed", rpcError.code, rpcError.message)
    return { status: "unavailable" }
  }

  const email = user.email ?? null
  return isAdmin === true
    ? { status: "admin", userId: user.id, email, supabase }
    : { status: "forbidden", email }
})

// First line of every admin page and admin Server Action:
//   const { supabase } = await requireAdmin()
// Route Handlers should call getAdminSession() and answer 401 / 403 / 503 themselves.
export async function requireAdmin() {
  const session = await getAdminSession()

  switch (session.status) {
    case "anonymous":
      redirect(LOGIN_PATH)
    case "forbidden":
      redirect(ACCESS_DENIED_PATH)
    case "unavailable":
      throw new Error("ADMIN_CHECK_UNAVAILABLE")
    default:
      return session
  }
}
