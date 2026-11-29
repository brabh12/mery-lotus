import "server-only"

import { WorkshopsScreen } from "@/components/admin/workshops/workshops-screen"
import { requireAdmin } from "@/lib/auth/admin"
import { shopToday } from "@/lib/format-date"
import { loadWorkshops, WORKSHOP_LIST_LIMIT, type WorkshopTab } from "@/lib/workshops/queries"

type SearchParams = Promise<Record<string, string | string[] | undefined>>

// Both /admin/workshops and /admin/workshops/new render it; the second one opens the add form.
export async function WorkshopsPageContent({
  searchParams,
  initialNew,
}: {
  searchParams: SearchParams
  initialNew: boolean
}) {
  const { supabase } = await requireAdmin()
  const tab: WorkshopTab = (await searchParams).when === "past" ? "past" : "upcoming"
  const workshops = await loadWorkshops(supabase, tab, shopToday())

  return (
    <WorkshopsScreen
      workshops={workshops}
      tab={tab}
      truncated={workshops.length >= WORKSHOP_LIST_LIMIT}
      initialNew={initialNew}
    />
  )
}
