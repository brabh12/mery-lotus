import type { Metadata } from "next"
import Link from "next/link"

import { EmptyState } from "@/components/admin/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { ReviewList } from "@/components/admin/reviews/review-list"
import { chipClass } from "@/components/chip"
import { loadReviews, countPendingReviews, REVIEW_LIMIT } from "@/lib/admin/reviews"
import { param } from "@/lib/admin/search-params"
import { requireAdmin } from "@/lib/auth/admin"
import { formatNumber } from "@/lib/format"
import type { ReviewStatus } from "@/lib/schemas/offers"

export const metadata: Metadata = { title: "التقييمات" }

const TABS: { status: ReviewStatus; label: string; empty: [string, string] }[] = [
  {
    status: "pending",
    label: "بانتظار المراجعة",
    empty: ["لا تقييمات تنتظر", "اطلبي رأي الزبونة من صفحة طلبيتها بعد تسليمها، ويصل تقييمها إلى هنا."],
  },
  { status: "published", label: "المنشورة", empty: ["لا تقييمات منشورة بعد", "ما تنشرينه يظهر في صفحة المنتج."] },
  { status: "hidden", label: "المخفية", empty: ["لا تقييمات مخفية", "التقييم المخفي لا تراه الزبونات."] },
]

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  const { supabase } = await requireAdmin()
  const asked = param(await searchParams, "status")
  const tab = TABS.find((entry) => entry.status === asked) ?? TABS[0]
  const [reviews, pending] = await Promise.all([loadReviews(supabase, tab.status), countPendingReviews(supabase)])

  return (
    <div className="max-w-2xl">
      <PageHeader title="التقييمات" back={{ href: "/admin/more", label: "المزيد" }} />
      <nav aria-label="حالة التقييمات" className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-2 p-0.5">
          {TABS.map(({ status, label }) => (
            <li key={status}>
              <Link
                href={status === "pending" ? "/admin/reviews" : `/admin/reviews?status=${status}`}
                aria-current={status === tab.status ? "page" : undefined}
                className={chipClass(status === tab.status)}
              >
                {label}
                {status === "pending" && pending > 0 ? <bdi dir="ltr">({formatNumber(pending)})</bdi> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p className="mb-4 text-sm text-pretty text-muted-foreground">
        انشري التقييمات الصادقة كلها، حتى الناقدة: إخفاء السلبية وحدها يُفقد الزبونات الثقة. أخفي ما فيه إساءة أو
        معلومات شخصية فقط.
      </p>

      {reviews.length === 0 ? (
        <EmptyState title={tab.empty[0]} description={tab.empty[1]} />
      ) : (
        <ReviewList reviews={reviews} />
      )}
      {reviews.length >= REVIEW_LIMIT ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          تعرض الشاشة {REVIEW_LIMIT} تقييماً على الأكثر.
        </p>
      ) : null}
    </div>
  )
}
