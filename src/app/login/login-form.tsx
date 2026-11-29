"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react"
import { useEffect, useRef, useState, useTransition } from "react"
import { Controller, useForm } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signInAction } from "@/lib/auth/actions"
import { AUTH_MESSAGES } from "@/lib/auth/messages"
import { ADMIN_HOME_PATH } from "@/lib/auth/paths"
import { loginSchema, type LoginValues } from "@/lib/auth/schema"

// Latin-script inputs: typed left to right, aligned with the other fields on the right.
const INPUT_CLASS = "h-12 bg-card px-3.5 text-end md:text-base"

export function LoginForm() {
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })
  // `attempt` lets the same message be announced and focused again.
  const [failure, setFailure] = useState<{ message: string; attempt: number } | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [leaving, setLeaving] = useState(false)
  const failureRef = useRef<HTMLDivElement>(null)
  const busy = isPending || leaving

  useEffect(() => {
    if (failure) failureRef.current?.focus()
  }, [failure])

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await signInAction(values).catch(() => ({
        ok: false as const,
        error: AUTH_MESSAGES.unavailable,
      }))
      if (!result.ok) {
        setFailure((previous) => ({
          message: result.error,
          attempt: (previous?.attempt ?? 0) + 1,
        }))
        return
      }
      setLeaving(true)
      // A full load, so no typed password stays behind in the browser's memory.
      window.location.replace(ADMIN_HOME_PATH)
    })
  })

  return (
    // method="post" keeps the password out of the address bar if submitted before scripts load.
    <form method="post" noValidate onSubmit={onSubmit}>
      <FieldGroup className="gap-4">
        {failure ? (
          <div
            key={failure.attempt}
            ref={failureRef}
            role="alert"
            tabIndex={-1}
            className="flex items-start gap-3 rounded-lg bg-destructive-soft p-3 text-sm text-destructive-soft-foreground"
          >
            <CircleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
            <p>{failure.message}</p>
          </div>
        ) : null}

        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="login-email">البريد الإلكتروني</FieldLabel>
              <Input
                {...field}
                id="login-email"
                type="email"
                inputMode="email"
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                aria-required="true"
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.error ? "login-email-error" : undefined}
                className={INPUT_CLASS}
              />
              <FieldError id="login-email-error" errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="login-password">كلمة المرور</FieldLabel>
              <div className="relative">
                <Input
                  {...field}
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="go"
                  aria-required="true"
                  aria-invalid={fieldState.invalid}
                  aria-describedby={fieldState.error ? "login-password-error" : undefined}
                  // The input is left to right, so its start padding clears the button on the left.
                  className={`${INPUT_CLASS} ps-12`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="إظهار كلمة المرور"
                  aria-pressed={showPassword}
                  aria-controls="login-password"
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="absolute inset-y-0.5 end-0.5 text-muted-foreground hover:bg-accent aria-pressed:text-primary"
                >
                  {showPassword ? (
                    <EyeOff className="size-5" strokeWidth={1.75} aria-hidden />
                  ) : (
                    <Eye className="size-5" strokeWidth={1.75} aria-hidden />
                  )}
                </Button>
              </div>
              <FieldError id="login-password-error" errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Button
          type="submit"
          disabled={busy}
          className="mt-2 h-12 w-full gap-2"
        >
          {busy ? (
            <>
              <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
              جارٍ تسجيل الدخول…
            </>
          ) : (
            "تسجيل الدخول"
          )}
        </Button>
      </FieldGroup>
    </form>
  )
}
