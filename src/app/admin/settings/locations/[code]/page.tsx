import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CommuneList } from "@/components/admin/settings/commune-list"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { EditWilaya } from "@/components/admin/settings/wilaya-controls"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "بلديات الولاية" }

export default async function WilayaPage({ params }: PageProps<"/admin/settings/locations/[code]">) {
  const { supabase } = await requireAdmin()
  const { code: raw } = await params
  if (!/^[1-9]\d?$/.test(raw)) notFound()
  const code = Number(raw)

  const [{ data: wilaya }, communes] = await Promise.all([
    supabase.from("wilayas").select("code, name_ar, name_latin, is_active").eq("code", code).maybeSingle().throwOnError(),
    supabase
      .from("communes")
      .select("id, name_ar, name_latin, is_active")
      .eq("wilaya_code", code)
      .order("name_ar")
      .throwOnError(),
  ])
  if (!wilaya) notFound()

  return (
    <SettingsPageFrame
      title={`ولاية ${wilaya.name_ar}`}
      back={{ href: "/admin/settings/locations", label: "الولايات والبلديات" }}
    >
      <div key={wilaya.code}>
        <div className="mb-8 flex flex-col items-start gap-2">
          {wilaya.is_active ? null : <p className="text-warning">الولاية متوقفة: لا تظهر للزبونات.</p>}
          <EditWilaya
            defaults={{
              isNew: false,
              code: String(wilaya.code),
              name_ar: wilaya.name_ar,
              name_latin: wilaya.name_latin ?? "",
            }}
          />
        </div>
        <CommuneList
          wilayaCode={wilaya.code}
          communes={communes.data.map((commune) => ({
            id: commune.id,
            name: commune.name_ar,
            latin: commune.name_latin,
            active: commune.is_active,
          }))}
        />
      </div>
    </SettingsPageFrame>
  )
}
