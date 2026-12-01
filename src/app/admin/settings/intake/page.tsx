import type { Metadata } from "next"

import { IntakeChannels } from "@/components/admin/settings/intake-channels"
import { OrdersOpenSwitch } from "@/components/admin/settings/orders-open-switch"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { IntakeForm } from "@/components/admin/settings/settings-forms"
import { getSettings } from "@/lib/admin/settings-data"
import { requireAdmin } from "@/lib/auth/admin"
import { clientText } from "@/lib/client-text"
import type { IntakeValues } from "@/lib/schemas/settings"

export const metadata: Metadata = { title: "استقبال الطلبيات" }

export default async function IntakePage() {
  const { supabase } = await requireAdmin()
  const settings = await getSettings(supabase)
  const defaults: IntakeValues = {
    closed_message: clientText(settings.closed_message) ?? "",
    default_prep_days: String(settings.default_prep_days),
    wedding_ready_days_before: String(settings.wedding_ready_days_before),
  }

  return (
    <SettingsPageFrame title="استقبال الطلبيات">
      <div className="flex flex-col gap-4">
        <OrdersOpenSwitch open={settings.orders_open} />
        <IntakeChannels
          catalogVisible={settings.catalog_visible}
          photoRequests={settings.photo_requests_enabled}
        />
        <IntakeForm key={JSON.stringify(defaults)} defaults={defaults} />
      </div>
    </SettingsPageFrame>
  )
}
