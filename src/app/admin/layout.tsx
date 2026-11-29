import type { Metadata, Viewport } from "next"
import { redirect } from "next/navigation"
import { Suspense, type ReactNode } from "react"

import { AdminShell } from "@/components/admin/admin-shell"
import { ErrorState } from "@/components/admin/error-state"
import { ShellContentSkeleton } from "@/components/admin/skeletons"
import { getAdminSession } from "@/lib/auth/admin"
import { ACCESS_DENIED_PATH, LOGIN_PATH } from "@/lib/auth/paths"
import { adminPwaMetadata, adminViewport } from "@/lib/pwa"

export const metadata: Metadata = {
  ...adminPwaMetadata,
  title: { default: "إدارة Mery's LotuS", template: "%s · إدارة Mery's LotuS" },
}

export const viewport: Viewport = adminViewport

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminShell>
      <Suspense fallback={<ShellContentSkeleton />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </AdminShell>
  )
}

// Nothing under /admin renders for a visitor who is not an admin. Pages and Server Actions
// still call requireAdmin() themselves: this layout does not run again on in-app navigation.
async function AdminGate({ children }: { children: ReactNode }) {
  const session = await getAdminSession()

  if (session.status === "anonymous") redirect(LOGIN_PATH)
  if (session.status === "forbidden") redirect(ACCESS_DENIED_PATH)
  if (session.status === "unavailable") {
    return (
      <ErrorState
        title="تعذّر التحقق من الحساب"
        description="تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
      />
    )
  }
  return children
}
