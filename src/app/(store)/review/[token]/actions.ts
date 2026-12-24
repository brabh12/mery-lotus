"use server"

import { allowAll, clientIp, ipRateKey } from "@/lib/anti-abuse"
import { dbErrorCode, type SubmitReviewPayload } from "@/lib/rpc-types"
import { reviewSchema, type ReviewInput } from "@/lib/store/review-schema"
import { createAdminClient } from "@/lib/supabase/admin"

export type ReviewResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "rate_limited" | "closed" | "unavailable" }

const REVIEWS_PER_IP_HOUR = 20
const REVIEWS_PER_IP_DAY = 60

// Same pipeline as the other public forms: Zod, honeypot, rate limits, then the database function
// with the service role. The review stays hidden until the owner publishes it.
export async function submitReview(input: ReviewInput): Promise<ReviewResult> {
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success || parsed.data.honeypot !== "") return { ok: false, reason: "invalid" }
  const { token, product_id, rating, body, display_name } = parsed.data

  try {
    const ip = await clientIp()
    const allowed = await allowAll([
      { key: ipRateKey("review", ip), max: REVIEWS_PER_IP_HOUR, window: "1 hour" },
      { key: ipRateKey("review:day", ip), max: REVIEWS_PER_IP_DAY, window: "24 hours" },
    ])
    if (!allowed) return { ok: false, reason: "rate_limited" }

    const payload: SubmitReviewPayload = { token, product_id, rating, body: body || null, display_name }
    const { error } = await createAdminClient().rpc("submit_review", { payload })
    if (error) {
      const code = dbErrorCode(error)
      if (code === "ML_REVIEW_UNAVAILABLE") return { ok: false, reason: "closed" }
      if (code) return { ok: false, reason: "invalid" }
      throw error
    }
    return { ok: true }
  } catch (error) {
    console.error("submitReview failed", error)
    return { ok: false, reason: "unavailable" }
  }
}
