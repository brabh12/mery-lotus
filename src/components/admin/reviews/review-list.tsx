"use client"

import { Eye, EyeOff, Star } from "lucide-react"
import Link from "next/link"

import { setReviewStatus } from "@/app/admin/reviews/actions"
import { toastWithUndo } from "@/components/admin/forms/undo-toast"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { outlineButton, primaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { AdminReview } from "@/lib/admin/reviews"
import { formatDate } from "@/lib/format-date"
import type { ReviewStatus } from "@/lib/schemas/offers"
import { cn } from "@/lib/utils"

export function ReviewList({ reviews }: { reviews: AdminReview[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </ul>
  )
}

function ReviewCard({ review }: { review: AdminReview }) {
  const { run, pending } = useAdminAction()
  const { id, status, rating, order } = review

  // The card leaves this list at once; «تراجع» brings it back.
  function decide(next: ReviewStatus) {
    run(() => setReviewStatus({ id, status: next }), {
      onSuccess: () =>
        toastWithUndo(
          next === "published" ? "نُشر التقييم" : "أُخفي التقييم",
          () => setReviewStatus({ id, status }),
          "أُعيد التقييم كما كان"
        ),
    })
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Stars rating={rating} />
        <span className="text-sm text-muted-foreground">{formatDate(review.created_at)}</span>
      </div>
      <div>
        <h2 className="font-semibold wrap-anywhere">{review.product}</h2>
        {review.body ? (
          <p className="mt-1 whitespace-pre-line wrap-anywhere">{review.body}</p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">نجوم فقط، دون نص.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
        <span>
          الاسم الظاهر: <bdi>{review.display_name}</bdi>
        </span>
        <Link href={`/admin/orders/${order.id}`} className={textButton}>
          طلبية <bdi>{order.customer}</bdi>
          <bdi dir="ltr" className="tabular-nums">
            {order.reference}
          </bdi>
        </Link>
      </div>
      <div className="flex gap-2">
        {status === "published" ? null : (
          <Button
            type="button"
            disabled={pending}
            className={cn(primaryButton, "flex-1 gap-2")}
            onClick={() => decide("published")}
          >
            <Eye aria-hidden className="size-5" strokeWidth={1.75} />
            نشر
          </Button>
        )}
        {status === "hidden" ? null : (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className={cn(outlineButton, "flex-1 gap-2")}
            onClick={() => decide("hidden")}
          >
            <EyeOff aria-hidden className="size-5" strokeWidth={1.75} />
            إخفاء
          </Button>
        )}
      </div>
    </li>
  )
}

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} من 5 نجوم`} className="flex gap-0.5 text-primary">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden
          className={cn("size-5", star <= rating ? "fill-current" : "text-muted-foreground")}
          strokeWidth={1.75}
        />
      ))}
    </span>
  )
}
