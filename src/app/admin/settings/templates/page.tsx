import type { Metadata } from "next"

import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { TemplateManager } from "@/components/admin/settings/template-manager"
import { requireAdmin } from "@/lib/auth/admin"
import { BUILT_IN_TEMPLATE_KEYS } from "@/lib/schemas/settings"

export const metadata: Metadata = { title: "قوالب الرسائل" }

export default async function TemplatesPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase
    .from("message_templates")
    .select("id, key, name, body, is_active")
    .order("sort_order")
    .order("name")
    .throwOnError()

  return (
    <SettingsPageFrame title="قوالب الرسائل" description="رسائل جاهزة لواتساب، تُملأ بمعلومات الطلبية عند الإرسال.">
      <TemplateManager
        templates={data.map((template) => ({
          id: template.id,
          name: template.name,
          body: template.body,
          active: template.is_active,
          builtIn: BUILT_IN_TEMPLATE_KEYS.includes(template.key),
        }))}
      />
    </SettingsPageFrame>
  )
}
