import type { Metadata, Viewport } from "next"

import { InvitePasswordForm } from "@/app/invite/invite-form"
import { AuthScreen } from "@/components/auth-screen"
import { adminPwaMetadata, adminViewport } from "@/lib/pwa"

export const metadata: Metadata = {
  ...adminPwaMetadata,
  title: "قبول الدعوة · Mery's LotuS",
}

export const viewport: Viewport = adminViewport

// Where the invitation email lands. The token is in the address and only the browser reads it.
export default function InvitePage() {
  return (
    <AuthScreen title={<bdi>Mery&apos;s LotuS</bdi>} description="دعوة إلى إدارة المتجر">
      <InvitePasswordForm />
    </AuthScreen>
  )
}
