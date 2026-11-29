import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { EditCompany } from "@/components/admin/settings/company-controls"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { RateEditor } from "@/components/admin/settings/rate-editor"
import { shownName } from "@/lib/admin/placeholder"
import { requireAdmin } from "@/lib/auth/admin"
import { clientText } from "@/lib/client-text"
import { isUuid } from "@/lib/utils"

export const metadata: Metadata = { title: "أسعار التوصيل" }

export default async function CompanyPage({ params }: PageProps<"/admin/settings/delivery/[companyId]">) {
  const { supabase } = await requireAdmin()
  const { companyId } = await params
  if (!isUuid(companyId)) notFound()

  const [{ data: company }, wilayas] = await Promise.all([
    supabase
      .from("delivery_companies")
      .select("*, delivery_rates(*)")
      .eq("id", companyId)
      .maybeSingle()
      .throwOnError(),
    supabase.from("wilayas").select("code, name_ar, is_active").order("code").throwOnError(),
  ])
  if (!company) notFound()

  const rates = Object.fromEntries(
    company.delivery_rates.map((rate) => [
      rate.wilaya_code,
      {
        home_fee: String(rate.home_fee),
        office_fee: String(rate.office_fee),
        home_enabled: rate.home_enabled,
        office_enabled: rate.office_enabled,
      },
    ])
  )

  return (
    <SettingsPageFrame title={shownName(company.name)} back={{ href: "/admin/settings/delivery", label: "التوصيل" }}>
      <div key={company.id}>
        <div className="mb-8 flex flex-col items-start gap-2">
          {company.notes && clientText(company.notes) ? (
            <p className="text-muted-foreground">{company.notes}</p>
          ) : null}
          {company.is_active ? null : <p className="text-warning">الشركة متوقفة: لا تظهر أسعارها للزبونات.</p>}
          <EditCompany
            defaults={{
              id: company.id,
              name: shownName(company.name, ""),
              notes: clientText(company.notes) ?? "",
              is_active: company.is_active,
              is_default: company.is_default,
            }}
          />
        </div>
        <RateEditor
          companyId={company.id}
          wilayas={wilayas.data.map((wilaya) => ({
            code: wilaya.code,
            name: wilaya.name_ar,
            active: wilaya.is_active,
          }))}
          rates={rates}
        />
      </div>
    </SettingsPageFrame>
  )
}
