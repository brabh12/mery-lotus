import "server-only"

import { OffersScreen } from "@/components/admin/offers/offers-screen"
import { loadOffers } from "@/lib/admin/offers/queries"
import type { OfferTab } from "@/lib/admin/offers/types"
import { requireAdmin } from "@/lib/auth/admin"

// Both /admin/offers and /admin/offers/new/<kind> render it; the second one opens the add form.
export async function OffersPageContent({ tab, initialNew }: { tab: OfferTab; initialNew: boolean }) {
  const { supabase } = await requireAdmin()
  const offers = await loadOffers(supabase)
  return <OffersScreen {...offers} tab={tab} initialNew={initialNew} />
}
