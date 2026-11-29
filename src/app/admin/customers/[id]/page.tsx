import { Phone } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CustomerBlacklist } from "@/components/admin/customers/customer-blacklist"
import { CustomerNotes } from "@/components/admin/customers/customer-notes"
import { CustomerOrders } from "@/components/admin/customers/customer-orders"
import { CustomerWorkshops } from "@/components/admin/customers/customer-workshops"
import { PageHeader } from "@/components/admin/page-header"
import { WhatsappButton } from "@/components/admin/orders/detail/template-sheet"
import { FlagBadges } from "@/components/admin/orders/status-chip"
import { outlineButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { requireAdmin } from "@/lib/auth/admin"
import { loadCustomerDetail } from "@/lib/customers/queries"
import { loadTemplates } from "@/lib/orders/queries"
import { cn, isUuid } from "@/lib/utils"

export const metadata: Metadata = { title: "تفاصيل الزبونة" }

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!isUuid(id)) notFound()

  const [detail, templates] = await Promise.all([
    loadCustomerDetail(supabase, id),
    loadTemplates(supabase),
  ])
  if (!detail) notFound()

  return (
    <div className="max-w-2xl">
      <PageHeader title={detail.name} back={{ href: "/admin/customers", label: "الزبونات" }} />

      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4" aria-label="بيانات الزبونة">
          <p className="tabular-nums">
            <bdi dir="ltr">{detail.phone}</bdi>
          </p>
          {detail.instagram ? (
            <a
              href={`https://instagram.com/${encodeURIComponent(detail.instagram)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(textButton, "-ms-2 self-start")}
            >
              <bdi dir="ltr">@{detail.instagram}</bdi>
              <span className="sr-only">على إنستغرام</span>
            </a>
          ) : null}
          <FlagBadges flags={{ blacklisted: detail.isBlacklisted }} />
          <div className="flex gap-2">
            <Button asChild variant="outline" className={cn(outlineButton, "flex-1 gap-2")}>
              <a href={`tel:${detail.phone}`}>
                <Phone aria-hidden className="size-5" strokeWidth={1.75} />
                اتصال
              </a>
            </Button>
            <WhatsappButton
              phone={detail.phone}
              templates={templates}
              values={{ name: detail.name, ref: "", total: "", balance: "", date: "" }}
            />
          </div>
        </section>

        <CustomerOrders detail={detail} />
        <CustomerWorkshops detail={detail} />
        <CustomerNotes customerId={detail.id} notes={detail.notes} />
        <CustomerBlacklist
          customerId={detail.id}
          isBlacklisted={detail.isBlacklisted}
          reason={detail.blacklistReason}
        />
      </div>
    </div>
  )
}
