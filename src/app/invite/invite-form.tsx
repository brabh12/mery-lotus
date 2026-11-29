"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, LoaderCircle } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"

import { SubmitButton } from "@/components/admin/forms/buttons"
import { TextField } from "@/components/admin/forms/fields"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { ADMIN_HOME_PATH, LOGIN_PATH } from "@/lib/auth/paths"
import { newPasswordSchema } from "@/lib/schemas/settings"
import { createClient } from "@/lib/supabase/client"

type State = { step: "checking" } | { step: "invalid" } | { step: "ready"; email: string }

export function InvitePasswordForm() {
  const [state, setState] = useState<State>({ step: "checking" })
  const [failure, setFailure] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const started = useRef(false) // the token can be used once
  const form = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  })

  useEffect(() => {
    if (started.current) return
    started.current = true

    // Supabase sends either #access_token=… (default email) or ?token_hash=… (custom email).
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const query = new URLSearchParams(window.location.search)
    const access = hash.get("access_token")
    const refresh = hash.get("refresh_token")
    const tokenHash = query.get("token_hash")
    const invited = hash.get("type") === "invite" || query.get("type") === "invite"
    // Out of the address bar before the client starts, so it never tries to read it itself.
    window.history.replaceState(null, "", window.location.pathname)

    async function accept() {
      if (!invited || !((access && refresh) || tokenHash)) return null
      const auth = createClient().auth
      const result = tokenHash
        ? await auth.verifyOtp({ token_hash: tokenHash, type: "invite" })
        : await auth.setSession({ access_token: access!, refresh_token: refresh! })
      return result.error ? null : (result.data.user?.email ?? null)
    }

    accept()
      .catch(() => null)
      .then((email) => setState(email ? { step: "ready", email } : { step: "invalid" }))
  }, [])

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setFailure(null)
    const { error } = await createClient()
      .auth.updateUser({ password })
      .catch(() => ({ error: { code: "network" } }))
    if (error) {
      setFailure(
        error.code === "weak_password"
          ? "كلمة المرور ضعيفة. اختاري كلمة أطول تجمع حروفاً وأرقاماً."
          : "تعذّر حفظ كلمة المرور. تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
      )
      return
    }
    setLeaving(true)
    window.location.replace(ADMIN_HOME_PATH)
  })

  if (state.step === "checking") {
    return (
      <p role="status" className="flex items-center justify-center gap-2 text-muted-foreground">
        <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
        جارٍ التحقق من الدعوة…
      </p>
    )
  }

  if (state.step === "invalid") {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p role="alert">
          رابط الدعوة غير صالح أو انتهت مدته. اطلبي دعوة جديدة من إدارة المتجر. إذا اخترتِ كلمة المرور من
          قبل فسجّلي الدخول بها.
        </p>
        <Button asChild className={primaryButton}>
          <Link href={LOGIN_PATH}>تسجيل الدخول</Link>
        </Button>
      </div>
    )
  }

  return (
    <form method="post" noValidate onSubmit={onSubmit}>
      <FieldGroup className="gap-4">
        <p className="text-center">
          اختاري كلمة مرور للحساب <bdi dir="ltr" className="font-medium break-all">{state.email}</bdi>
        </p>
        {failure ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive-soft p-3 text-sm text-destructive-soft-foreground">
            <CircleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
            {failure}
          </p>
        ) : null}
        <TextField control={form.control} name="password" label="كلمة المرور" type="password" dir="ltr" autoComplete="new-password" description="8 أحرف على الأقل." />
        <TextField control={form.control} name="confirm" label="تأكيد كلمة المرور" type="password" dir="ltr" autoComplete="new-password" />
        <SubmitButton pending={form.formState.isSubmitting || leaving} className="w-full">
          حفظ كلمة المرور والدخول
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}
