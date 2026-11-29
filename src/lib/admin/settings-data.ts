import "server-only"

import type { AdminContext } from "@/lib/admin/action"

// The single settings row.
export async function getSettings(supabase: AdminContext["supabase"]) {
  const { data } = await supabase.from("settings").select("*").single().throwOnError()
  return data
}
