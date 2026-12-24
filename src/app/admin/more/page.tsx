import { ChevronRight, Hourglass } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { StateBadge } from "@/components/admin/badge"
import { MORE_ITEMS, REVIEWS_PATH } from "@/components/admin/nav-items"
import { PageHeader } from "@/components/admin/page-header"
import { SignOutButton } from "@/components/admin/sign-out-button"
import { countReviews } from "@/lib/admin/count"
import { countPendingReviews } from "@/lib/admin/reviews"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "المزيد" }

export default async function MorePage() {
  const { email, supabase } = await requireAdmin()
  const pendingReviews = await countPendingReviews(supabase)

  return (
    <div className="max-w-2xl">
      <PageHeader title="المزيد" />
      <nav aria-label="أقسام المتجر">
        <ul className="divide-y rounded-2xl border bg-card">
          {MORE_ITEMS.map(({ href, label, icon: Icon }) => (
            <li key={href} className="group">
              <Link
                href={href}
                className="flex min-h-14 items-center gap-3 px-4 transition-colors group-first:rounded-t-2xl group-last:rounded-b-2xl hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
              >
                <Icon className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                <span className="flex-1 font-medium">{label}</span>
                {href === REVIEWS_PATH && pendingReviews > 0 ? (
                  <StateBadge icon={Hourglass} tone="accent">
                    {countReviews(pendingReviews)}
                    <span className="sr-only"> بانتظار المراجعة</span>
                  </StateBadge>
                ) : null}
                {/* Mirrored: "forward" points to the left in Arabic. */}
                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* Kept apart from the sections so it is not tapped by mistake. */}
      <div className="mt-12 flex flex-col items-start gap-3">
        {email ? (
          <p className="text-sm text-muted-foreground">
            الحساب الحالي: <bdi dir="ltr" className="break-all">{email}</bdi>
          </p>
        ) : null}
        <SignOutButton />
      </div>
    </div>
  )
}
