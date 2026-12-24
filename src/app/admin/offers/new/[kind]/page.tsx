import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { OffersPageContent } from "@/components/admin/offers/offers-page"
import type { OfferTab } from "@/lib/admin/offers/types"

export const metadata: Metadata = { title: "عرض جديد" }

const TABS: Record<string, OfferTab> = {
  announcement: "announcements",
  discount: "discounts",
  coupon: "coupons",
}

// The addresses of the "+" sheet.
export default async function NewOfferPage({ params }: PageProps<"/admin/offers/new/[kind]">) {
  const { kind } = await params
  if (!Object.hasOwn(TABS, kind)) notFound()
  return <OffersPageContent tab={TABS[kind]} initialNew />
}
