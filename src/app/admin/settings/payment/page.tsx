import type { Metadata } from "next"

import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { PaymentForm } from "@/components/admin/settings/settings-forms"
import { getSettings } from "@/lib/admin/settings-data"
import { requireAdmin } from "@/lib/auth/admin"
import { clientText } from "@/lib/client-text"
import type { PaymentValues } from "@/lib/schemas/settings"

export const metadata: Metadata = { title: "معلومات الدفع" }

export default async function PaymentPage() {
  const { supabase } = await requireAdmin()
  const settings = await getSettings(supabase)
  const defaults: PaymentValues = { payment_info: clientText(settings.payment_info) ?? "" }

  return (
    <SettingsPageFrame title="معلومات الدفع">
      <PaymentForm key={JSON.stringify(defaults)} defaults={defaults} />
    </SettingsPageFrame>
  )
}
