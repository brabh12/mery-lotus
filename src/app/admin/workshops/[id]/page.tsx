import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { WorkshopDetail } from "@/components/admin/workshops/workshop-detail"
import { requireAdmin } from "@/lib/auth/admin"
import { loadWorkshop } from "@/lib/workshops/queries"
import { isUuid } from "@/lib/utils"

export const metadata: Metadata = { title: "تفاصيل الورشة" }

export default async function WorkshopPage({ params }: PageProps<"/admin/workshops/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!isUuid(id)) notFound()

  const data = await loadWorkshop(supabase, id)
  if (!data) notFound()

  return (
    // The key keeps an open sheet from carrying over to another workshop.
    <WorkshopDetail
      key={data.workshop.id}
      workshop={data.workshop}
      bookings={data.bookings}
      started={data.started}
    />
  )
}
