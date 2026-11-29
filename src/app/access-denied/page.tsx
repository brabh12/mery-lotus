import type { Metadata, Viewport } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"

import { ErrorState } from "@/components/admin/error-state"
import { SignOutButton } from "@/components/admin/sign-out-button"
import { AuthScreen } from "@/components/auth-screen"
import { Skeleton } from "@/components/ui/skeleton"
import { getAdminSession } from "@/lib/auth/admin"
import { ADMIN_HOME_PATH, LOGIN_PATH } from "@/lib/auth/paths"
import { adminPwaMetadata, adminViewport } from "@/lib/pwa"

export const metadata: Metadata = {
  ...adminPwaMetadata,
  title: "لا توجد صلاحية · Mery's LotuS",
}

export const viewport: Viewport = adminViewport

export default function AccessDeniedPage() {
  return (
    <AuthScreen
      title="لا توجد صلاحية"
      description="هذا الحساب لا يملك صلاحية الدخول إلى إدارة المتجر."
    >
      <Suspense fallback={<Skeleton className="h-32 w-full rounded-lg" />}>
        <AccountDetails />
      </Suspense>
    </AuthScreen>
  )
}

// For signed-in people who are not admins. Everyone else is sent where they belong.
async function AccountDetails() {
  const session = await getAdminSession()

  if (session.status === "anonymous") redirect(LOGIN_PATH)
  if (session.status === "admin") redirect(ADMIN_HOME_PATH)
  if (session.status === "unavailable") {
    return (
      <ErrorState
        title="تعذّر التحقق من الحساب"
        description="تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
      />
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {session.email ? (
        <p>
          الحساب الحالي:
          <br />
          <bdi dir="ltr" className="font-medium break-all">
            {session.email}
          </bdi>
        </p>
      ) : null}
      <p className="text-pretty text-muted-foreground">
        سجّلي الخروج ثم ادخلي بحساب الإدارة، أو اطلبي من إدارة المتجر إضافة هذا الحساب.
      </p>
      <SignOutButton className="w-full" />
    </div>
  )
}
