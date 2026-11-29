import type { Metadata, Viewport } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"

import { LoginForm } from "@/app/login/login-form"
import { AuthScreen } from "@/components/auth-screen"
import { getAdminSession } from "@/lib/auth/admin"
import { ADMIN_HOME_PATH } from "@/lib/auth/paths"
import { adminPwaMetadata, adminViewport } from "@/lib/pwa"

export const metadata: Metadata = {
  ...adminPwaMetadata,
  title: "تسجيل الدخول · Mery's LotuS",
}

export const viewport: Viewport = adminViewport

export default function LoginPage() {
  return (
    <AuthScreen title={<bdi>Mery&apos;s LotuS</bdi>} description="تسجيل الدخول إلى إدارة المتجر">
      <LoginForm />
      <Suspense fallback={null}>
        <SkipIfSignedIn />
      </Suspense>
    </AuthScreen>
  )
}

// An admin who is already signed in goes straight to the app. The form does not wait for this.
async function SkipIfSignedIn() {
  const session = await getAdminSession()
  if (session.status === "admin") redirect(ADMIN_HOME_PATH)
  return null
}
