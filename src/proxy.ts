import type { NextRequest } from "next/server"
import { updateSession } from "@/lib/supabase/middleware"

export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  // Only the admin area and login need the session. The public order form stays static-friendly.
  matcher: ["/admin/:path*", "/login"],
}
