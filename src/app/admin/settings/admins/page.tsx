import { Hourglass, UserRound } from "lucide-react"
import type { Metadata } from "next"

import { StateBadge } from "@/components/admin/badge"
import { InviteForm, ResendInvite } from "@/components/admin/settings/invite-controls"
import { SettingsPageFrame } from "@/components/admin/settings/page-frame"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDate } from "@/lib/format-date"
import { createAdminClient } from "@/lib/supabase/admin"

export const metadata: Metadata = { title: "حسابات الإدارة" }

export default async function AdminsPage() {
  // requireAdmin comes first: the service role below reads other people's accounts.
  const { supabase, userId } = await requireAdmin()
  const { data: admins } = await supabase
    .from("admins")
    .select("user_id, display_name, created_at")
    .order("created_at")
    .throwOnError()

  // Email addresses live in Supabase Auth, which only the service role can read.
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : null
  const people = await Promise.all(
    admins.map(async (admin) => {
      const account = service ? await service.auth.admin.getUserById(admin.user_id) : null
      if (account?.error) console.error("getUserById failed", account.error.message)
      const user = account?.data.user
      return {
        id: admin.user_id,
        name: admin.display_name,
        email: user?.email ?? null,
        pending: Boolean(user && !user.last_sign_in_at),
        since: admin.created_at,
      }
    })
  )

  return (
    <SettingsPageFrame title="حسابات الإدارة">
      <ul className="divide-y rounded-2xl border bg-card">
        {people.map((person) => (
          <li key={person.id} className="flex items-start gap-3 p-4">
            <UserRound className="mt-1 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <p className="font-medium wrap-anywhere">
                {person.name || (person.email ? <bdi dir="ltr">{person.email}</bdi> : "حساب بلا اسم")}
                {person.id === userId ? <span className="font-normal text-muted-foreground"> (أنتِ)</span> : null}
              </p>
              {person.name && person.email ? (
                <bdi dir="ltr" className="text-sm text-muted-foreground wrap-anywhere">{person.email}</bdi>
              ) : null}
              <p className="text-sm text-muted-foreground">منذ {formatDate(person.since)}</p>
              {person.pending && person.id !== userId ? (
                <div className="flex flex-col items-start gap-2">
                  <StateBadge icon={Hourglass} tone="warning">بانتظار أول دخول</StateBadge>
                  {person.email ? <ResendInvite email={person.email} /> : null}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {service ? null : <p className="mt-2 text-sm text-muted-foreground">عناوين البريد والدعوات غير متاحة: الخادم غير مهيأ بعد.</p>}

      <h2 className="mt-8 mb-3 text-lg font-semibold">دعوة حساب جديد</h2>
      <InviteForm />
    </SettingsPageFrame>
  )
}
