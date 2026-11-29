import { ChevronRight, CircleAlert, EyeOff, Star } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { StateBadge } from "@/components/admin/badge"
import { EmptyState } from "@/components/admin/empty-state"
import { AddCompany } from "@/components/admin/settings/company-controls"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { countWilayas } from "@/lib/admin/count"
import { needsEditing, shownName } from "@/lib/admin/placeholder"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "التوصيل" }

export default async function DeliveryPage() {
  const { supabase } = await requireAdmin()
  const { data: companies } = await supabase
    .from("delivery_companies")
    .select("id, name, is_active, is_default, delivery_rates(count)")
    .order("sort_order")
    .order("name")
    .throwOnError()
  const add = <AddCompany isFirst={companies.length === 0} />

  return (
    <SettingsPageFrame title="التوصيل" description="شركات التوصيل وأسعارها لكل ولاية.">
      {companies.length === 0 ? (
        <EmptyState title="لا توجد شركة توصيل" description="بلا شركة وأسعار لا تستطيع الزبونة إرسال طلبيتها." action={add} />
      ) : (
        <>
          <div className="mb-4">{add}</div>
          <ul className="divide-y rounded-2xl border bg-card">
            {companies.map((company) => (
              <li key={company.id} className="group">
                <Link
                  href={`/admin/settings/delivery/${company.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors group-first:rounded-t-2xl group-last:rounded-b-2xl hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
                >
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <span className="font-medium wrap-anywhere">{shownName(company.name)}</span>
                    <span className="text-sm text-muted-foreground">
                      أسعار: {countWilayas(company.delivery_rates[0]?.count ?? 0)}
                    </span>
                    <span className="flex flex-wrap gap-1.5 empty:hidden">
                      {company.is_default ? <StateBadge icon={Star} tone="accent">الافتراضية</StateBadge> : null}
                      {company.is_active ? null : <StateBadge icon={EyeOff}>متوقفة</StateBadge>}
                      {needsEditing(company.name) ? <StateBadge icon={CircleAlert} tone="warning">أضيفي اسم الشركة</StateBadge> : null}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </SettingsPageFrame>
  )
}
