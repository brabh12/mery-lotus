import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { outlineButton } from "@/components/order/ui"
import { StoreNotice } from "@/components/store/notice"
import { Photo } from "@/components/store/photo"
import { ReviewForm } from "@/components/store/review-form"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { ReviewForm as ReviewFormData } from "@/lib/rpc-types"
import { createAdminClient } from "@/lib/supabase/admin"
import { isUuid } from "@/lib/utils"

// The address is the key to the form. next.config.ts sends the same two rules as headers.
export const metadata: Metadata = {
  title: "رأيكِ يهمّنا · Mery's LotuS",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default function ReviewPage({ params }: PageProps<"/review/[token]">) {
  return (
    <div className="mx-auto w-full max-w-lg px-4 pt-6 md:px-6">
      <Suspense fallback={<ReviewSkeleton />}>
        <Review params={params} />
      </Suspense>
    </div>
  )
}

async function getReviewForm(token: string): Promise<ReviewFormData | "missing" | "error"> {
  await connection()
  if (!isUuid(token)) return "missing"
  try {
    const { data, error } = await createAdminClient().rpc("get_review_form", { p_token: token })
    if (error) throw error
    return (data as unknown as ReviewFormData | null) ?? "missing"
  } catch (error) {
    console.error("get_review_form failed", error)
    return "error"
  }
}

async function Review({ params }: Pick<PageProps<"/review/[token]">, "params">) {
  const { token } = await params
  const form = await getReviewForm(token)

  if (form === "error") {
    return (
      <StoreNotice title="تعذّر تحميل الصفحة" message="نعتذر منكِ، أعيدي المحاولة بعد قليل.">
        <Button asChild variant="outline" className={outlineButton}>
          <a href="">إعادة المحاولة</a>
        </Button>
      </StoreNotice>
    )
  }
  if (form === "missing" || !form.products.length) {
    return <StoreNotice title="هذا الرابط غير صالح" message="ربما نُسخ الرابط ناقصاً. افتحيه من رسالتنا مرة أخرى." />
  }

  return (
    <>
      <h1 className="text-2xl font-semibold wrap-anywhere">
        ما رأيكِ يا <bdi>{form.first_name}</bdi>؟
      </h1>
      <p className="mt-1 text-pretty text-muted-foreground">
        قيّمي قطع طلبيتكِ <bdi dir="ltr">{form.ref}</bdi>. يظهر رأيكِ في المتجر بعد موافقتنا عليه.
      </p>
      <ul className="mt-6 flex flex-col gap-4">
        {form.products.map((product) => (
          <li key={product.product_id} className="rounded-xl border bg-card p-4">
            <div className="mb-4 flex items-center gap-3">
              <Photo path={product.image_path} sizes="64px" className="h-20 w-16 shrink-0 rounded-lg" />
              <h2 className="text-lg font-semibold wrap-anywhere">{product.name}</h2>
            </div>
            <ReviewForm
              token={token}
              productId={product.product_id}
              productName={product.name}
              firstName={form.first_name}
              reviewed={product.reviewed}
            />
          </li>
        ))}
      </ul>
    </>
  )
}

function ReviewSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        جارٍ تحميل الصفحة…
      </p>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  )
}
