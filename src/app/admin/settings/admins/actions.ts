"use server"

import { headers } from "next/headers"

import { ActionError, adminAction } from "@/lib/admin/action"
import { INVITE_PATH } from "@/lib/auth/paths"
import { inviteSchema } from "@/lib/schemas/settings"
import { createAdminClient } from "@/lib/supabase/admin"

const NOT_CONFIGURED = "إرسال الدعوات غير مهيأ على الخادم. تواصلي مع الدعم التقني."

// Inviting grants full access, so adminAction (requireAdmin) runs before the service role is
// used. Calling it again for someone who has not accepted yet sends a new email.
export async function inviteAdmin(input: unknown) {
  return adminAction(
    inviteSchema,
    input,
    async ({ email, display_name }) => {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new ActionError(NOT_CONFIGURED)
      const service = createAdminClient()

      // Server Actions only accept requests whose Origin is this site. Supabase also checks
      // the address against its redirect allow-list.
      const origin = (await headers()).get("origin")
      const invited = await service.auth.admin.inviteUserByEmail(email, {
        redirectTo: origin ? `${origin}${INVITE_PATH}` : undefined,
      })

      let userId = invited.data.user?.id
      if (invited.error) {
        if (invited.error.status === 429) {
          throw new ActionError("أُرسلت رسائل كثيرة. انتظري قليلاً ثم أعيدي المحاولة.")
        }
        if (invited.error.code !== "email_exists") throw invited.error

        // The account already exists.
        const list = await service.auth.admin.listUsers({ perPage: 1000 })
        if (list.error) throw list.error
        const existing = list.data.users.find((user) => user.email?.toLowerCase() === email)
        if (existing) {
          const { data: admin } = await service
            .from("admins")
            .select("user_id")
            .eq("user_id", existing.id)
            .maybeSingle()
            .throwOnError()
          if (admin) throw new ActionError("هذا البريد من حسابات الإدارة بالفعل.", { email: "هذا البريد مضاف من قبل." })
        }
        // Accept it only if it was created by an invitation: anything else could be an
        // account somebody else opened with this address.
        if (!existing?.invited_at) {
          throw new ActionError("لهذا البريد حساب لم يُنشأ بدعوة. تواصلي مع الدعم التقني.", {
            email: "هذا البريد مستعمل.",
          })
        }
        userId = existing.id
      }
      if (!userId) throw new Error("inviteUserByEmail returned no user")

      // An existing row (invitation sent again) keeps its name.
      await service
        .from("admins")
        .upsert({ user_id: userId, display_name }, { onConflict: "user_id", ignoreDuplicates: true })
        .throwOnError()
      return { emailSent: !invited.error }
    },
    { revalidate: ["/admin/settings"] }
  )
}
