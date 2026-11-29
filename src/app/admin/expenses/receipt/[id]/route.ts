import { NextResponse } from "next/server"

import { requireAdmin } from "@/lib/auth/admin"
import { isUuid } from "@/lib/utils"

// Opens an expense's receipt. The bucket is private: this checks the admin, then redirects to a
// short-lived signed link. A link (not a Server Action) so that phones allow the new tab.
export async function GET(_request: Request, { params }: RouteContext<"/admin/expenses/receipt/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!isUuid(id)) return new NextResponse(null, { status: 404 })

  const { data } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .maybeSingle()
    .throwOnError()
  if (!data?.receipt_path) return new NextResponse(null, { status: 404 })

  const { data: signed, error } = await supabase.storage
    .from("receipts")
    .createSignedUrl(data.receipt_path, 60 * 5)
  if (error || !signed) {
    console.error("could not sign receipt link", error?.message)
    return new NextResponse(null, { status: 500 })
  }
  return NextResponse.redirect(signed.signedUrl)
}
