import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { CATALOG_TAG, logReadError, publicClient } from "@/lib/catalog"
import type { PublicReview, PublicWorkshopCard } from "@/lib/rpc-types"

// Extras of the store pages. A failed read leaves its section out and is tried again within a
// minute; the page around it stays prerendered.
const KEPT = { stale: 300, revalidate: 300, expire: 3600 }
const FAILED = { stale: 300, revalidate: 60, expire: 301 }

export async function getProductReviews(code: number): Promise<PublicReview[]> {
  "use cache"
  cacheTag(CATALOG_TAG)
  try {
    const { data, error } = await publicClient().rpc("get_product_reviews", { p_code: code })
    if (error) throw error
    cacheLife(KEPT)
    return (data as unknown as PublicReview[] | null) ?? []
  } catch (error) {
    logReadError("get_product_reviews", error)
    cacheLife(FAILED)
    return []
  }
}

export async function getPublicWorkshops(): Promise<PublicWorkshopCard[]> {
  "use cache"
  cacheTag(CATALOG_TAG)
  try {
    const { data, error } = await publicClient().rpc("get_public_workshops")
    if (error) throw error
    cacheLife(KEPT)
    // The copy may be an hour old: a workshop about to start is left out rather than shown late.
    const soon = Date.now() + 60 * 60 * 1000
    return ((data as unknown as PublicWorkshopCard[] | null) ?? []).filter(
      (workshop) => Date.parse(workshop.starts_at) > soon
    )
  } catch (error) {
    logReadError("get_public_workshops", error)
    cacheLife(FAILED)
    return []
  }
}
