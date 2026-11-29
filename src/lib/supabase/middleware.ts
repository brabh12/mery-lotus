import { createServerClient } from "@supabase/ssr"
import { isAuthRetryableFetchError } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"

import type { Database } from "@/lib/database.types"

const LOGIN_PATH = "/login"
const PROTECTED_PREFIX = "/admin"

// Refreshes the Supabase session cookies and guards /admin.
// Called from src/proxy.ts (Next 16 renamed "middleware" to "proxy").
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getUser() validates the session with Supabase Auth; getSession() does not.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  const isProtected = request.nextUrl.pathname.startsWith(PROTECTED_PREFIX)
  // A network outage is not a sign-out: let the page guard show a retry screen instead.
  const authUnreachable = isAuthRetryableFetchError(error)

  if (isProtected && !user && !authUnreachable) {
    const url = request.nextUrl.clone()
    url.pathname = LOGIN_PATH
    url.search = ""
    const redirectResponse = NextResponse.redirect(url)
    // Keep any cookie changes Supabase made (such as clearing a dead session).
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
    return redirectResponse
  }

  return response
}
