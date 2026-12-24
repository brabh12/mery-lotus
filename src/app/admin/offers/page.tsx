import type { Metadata } from "next"

import { OffersPageContent } from "@/components/admin/offers/offers-page"
import { param } from "@/lib/admin/search-params"
import { OFFER_TABS } from "@/lib/admin/offers/types"

export const metadata: Metadata = { title: "العروض" }

export default async function OffersPage({ searchParams }: PageProps<"/admin/offers">) {
  const asked = param(await searchParams, "tab")
  const tab = OFFER_TABS.find((entry) => entry === asked) ?? "announcements"
  return <OffersPageContent tab={tab} initialNew={false} />
}
