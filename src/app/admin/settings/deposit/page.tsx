import type { Metadata } from "next"

import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { DepositForm } from "@/components/admin/settings/settings-forms"
import { getSettings } from "@/lib/admin/settings-data"
import { requireAdmin } from "@/lib/auth/admin"
import type { DepositValues } from "@/lib/schemas/settings"

export const metadata: Metadata = { title: "العربون" }

export default async function DepositPage() {
  const { supabase } = await requireAdmin()
  const settings = await getSettings(supabase)
  const defaults: DepositValues = {
    deposit_percent: String(settings.deposit_percent),
    deposit_min_subtotal: String(settings.deposit_min_subtotal),
    deposit_always_wedding: settings.deposit_always_wedding,
  }

  return (
    <SettingsPageFrame title="العربون">
      <DepositForm key={JSON.stringify(defaults)} defaults={defaults} />
    </SettingsPageFrame>
  )
}
