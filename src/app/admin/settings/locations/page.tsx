import type { Metadata } from "next"

import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { WilayaList } from "@/components/admin/settings/wilaya-controls"
import { requireAdmin } from "@/lib/auth/admin"

export const metadata: Metadata = { title: "الولايات والبلديات" }

export default async function LocationsPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase
    .from("wilayas")
    .select("code, name_ar, name_latin, is_active, communes(count)")
    .order("code")
    .throwOnError()

  return (
    <SettingsPageFrame title="الولايات والبلديات" description="تختار الزبونة من الولايات المفعّلة التي لها سعر توصيل.">
      <WilayaList
        wilayas={data.map((wilaya) => ({
          code: wilaya.code,
          name: wilaya.name_ar,
          latin: wilaya.name_latin,
          active: wilaya.is_active,
          communes: wilaya.communes[0]?.count ?? 0,
        }))}
      />
    </SettingsPageFrame>
  )
}
