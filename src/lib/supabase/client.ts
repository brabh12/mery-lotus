import { createBrowserClient } from "@supabase/ssr"

import type { Database } from "@/lib/database.types"

// Browser client: uses only the public URL and anon key.
// Anon has no direct table privileges (RLS), so admin data never goes through here.
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
