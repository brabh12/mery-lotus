import type { ReactNode } from "react"

import { PageHeader } from "@/components/admin/page-header"

export const BACK_TO_SETTINGS = { href: "/admin/settings", label: "الإعدادات" }

export function SettingsPageFrame({
  title,
  description,
  back = BACK_TO_SETTINGS,
  children,
}: {
  title: string
  description?: string
  back?: { href: string; label: string }
  children: ReactNode
}) {
  return (
    <div className="max-w-2xl">
      <PageHeader title={title} description={description} back={back} />
      {children}
    </div>
  )
}
