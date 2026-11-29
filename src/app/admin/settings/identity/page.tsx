import type { Metadata } from "next"

import { LogoUploader } from "@/components/admin/settings/logo-uploader"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { IdentityForm } from "@/components/admin/settings/settings-forms"
import { getSettings } from "@/lib/admin/settings-data"
import { requireAdmin } from "@/lib/auth/admin"
import type { IdentityValues } from "@/lib/schemas/settings"

export const metadata: Metadata = { title: "الهوية" }

export default async function IdentityPage() {
  const { supabase } = await requireAdmin()
  const settings = await getSettings(supabase)
  const defaults: IdentityValues = {
    shop_name: settings.shop_name,
    whatsapp_number: settings.whatsapp_number ?? "",
  }

  return (
    <SettingsPageFrame title="الهوية">
      <div className="flex flex-col gap-4">
        <IdentityForm key={JSON.stringify(defaults)} defaults={defaults} />
        <LogoUploader path={settings.logo_path} />
      </div>
    </SettingsPageFrame>
  )
}
