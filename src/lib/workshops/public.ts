import "server-only"

import { connection } from "next/server"

import type { PublicWorkshop } from "@/lib/rpc-types"
import { createClient } from "@/lib/supabase/server"
import { isUuid } from "@/lib/utils"

// Fresh on every request, so the remaining seats are current.
// "missing": no such workshop open to the public. "error": it could not be read.
export async function getPublicWorkshop(id: string): Promise<PublicWorkshop | "missing" | "error"> {
  // Outside the try: during prerender this never resolves, and that must not be caught.
  await connection()
  if (!isUuid(id)) return "missing"
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("get_public_workshop", { p_id: id })
    if (error) throw error
    return (data as unknown as PublicWorkshop | null) ?? "missing"
  } catch (error) {
    console.error("get_public_workshop failed", error)
    return "error"
  }
}
