import {
  ChevronRight,
  CircleAlert,
  CreditCard,
  HandCoins,
  MapPin,
  MessageSquareText,
  Store,
  ToggleRight,
  Truck,
  UserCog,
  type LucideIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { PageHeader } from "@/components/admin/page-header"
import { countAdmins, countCommunes, countCompanies, countTemplates, countWilayas } from "@/lib/admin/count"
import { getSettings } from "@/lib/admin/settings-data"
import { requireAdmin } from "@/lib/auth/admin"
import { clientText } from "@/lib/client-text"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "الإعدادات" }

type Section = {
  href: string
  label: string
  icon: LucideIcon
  summary: ReactNode
  warning?: boolean // something customers need is missing
  mirror?: boolean // directional icon
}

export default async function SettingsPage() {
  const { supabase } = await requireAdmin()
  const head = { count: "exact", head: true } as const
  const [settings, companies, pricedRates, wilayas, communes, templates, admins] = await Promise.all([
    getSettings(supabase),
    supabase.from("delivery_companies").select("id", head).throwOnError(),
    supabase.from("delivery_rates").select("company_id", head).or("home_fee.gt.0,office_fee.gt.0").throwOnError(),
    supabase.from("wilayas").select("code", head).throwOnError(),
    supabase.from("communes").select("id", head).throwOnError(),
    supabase.from("message_templates").select("id", head).throwOnError(),
    supabase.from("admins").select("user_id", head).throwOnError(),
  ])

  const hasPayment = Boolean(clientText(settings.payment_info))
  const groups: Section[][] = [
    [
      {
        href: "identity",
        label: "الهوية",
        icon: Store,
        summary: settings.whatsapp_number ? <bdi>{settings.shop_name}</bdi> : "رقم واتساب لم يُضبط بعد",
        warning: !settings.whatsapp_number,
      },
      {
        href: "intake",
        label: "استقبال الطلبيات",
        icon: ToggleRight,
        summary: !settings.orders_open
          ? "متوقف حالياً"
          : !settings.catalog_visible
            ? "مفتوح، بالصورة فقط"
            : settings.photo_requests_enabled
              ? "مفتوح، بالمنتجات والصورة"
              : "مفتوح",
        warning: !settings.orders_open,
      },
    ],
    [
      {
        href: "deposit",
        label: "العربون",
        icon: HandCoins,
        summary: settings.deposit_percent ? (
          <>
            <bdi dir="ltr">{settings.deposit_percent}%</bdi> من قيمة المنتجات
          </>
        ) : (
          "بلا عربون"
        ),
      },
      {
        href: "payment",
        label: "معلومات الدفع",
        icon: CreditCard,
        summary: hasPayment ? "مُضافة" : "لم تُضف بعد",
        warning: !hasPayment,
      },
    ],
    [
      {
        href: "delivery",
        label: "التوصيل",
        icon: Truck,
        mirror: true,
        summary: pricedRates.count ? countCompanies(companies.count ?? 0) : "الأسعار لم تُضبط بعد",
        warning: !pricedRates.count,
      },
      {
        href: "locations",
        label: "الولايات والبلديات",
        icon: MapPin,
        summary: `${countWilayas(wilayas.count ?? 0)}، ${countCommunes(communes.count ?? 0)}`,
      },
    ],
    [
      {
        href: "templates",
        label: "قوالب الرسائل",
        icon: MessageSquareText,
        summary: countTemplates(templates.count ?? 0),
      },
      { href: "admins", label: "حسابات الإدارة", icon: UserCog, summary: countAdmins(admins.count ?? 0) },
    ],
  ]

  return (
    <div className="max-w-2xl">
      <PageHeader title="الإعدادات" back={{ href: "/admin/more", label: "المزيد" }} />
      <nav aria-label="أقسام الإعدادات" className="flex flex-col gap-4">
        {groups.map((sections) => (
          <ul key={sections[0].href} className="divide-y rounded-2xl border bg-card">
            {sections.map(({ href, label, icon: Icon, summary, warning, mirror }) => (
              <li key={href} className="group">
                <Link
                  href={`/admin/settings/${href}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors group-first:rounded-t-2xl group-last:rounded-b-2xl hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
                >
                  <Icon
                    className={cn("size-5 shrink-0 text-muted-foreground", mirror && "rtl:-scale-x-100")}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{label}</span>
                    <span className={cn("flex items-center gap-1.5 text-sm", warning ? "text-warning" : "text-muted-foreground")}>
                      {warning ? <CircleAlert className="size-4 shrink-0" strokeWidth={1.75} aria-hidden /> : null}
                      <span className="min-w-0 truncate">{summary}</span>
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </nav>
    </div>
  )
}
