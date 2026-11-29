"use client"

import { LoaderCircle, LogOut } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { signOutAction } from "@/lib/auth/actions"
import { AUTH_MESSAGES } from "@/lib/auth/messages"
import { LOGIN_PATH } from "@/lib/auth/paths"
import { cn } from "@/lib/utils"

export function SignOutButton({ className }: { className?: string }) {
  const [isPending, startTransition] = useTransition()
  const [leaving, setLeaving] = useState(false)
  const busy = isPending || leaving

  function signOut() {
    startTransition(async () => {
      const result = await signOutAction().catch(() => ({
        ok: false as const,
        error: AUTH_MESSAGES.unavailable,
      }))
      if (!result.ok) {
        toast.error("تعذّر تسجيل الخروج.", { description: result.error })
        return
      }
      setLeaving(true)
      // A full load drops every admin page still held in the browser's memory.
      window.location.replace(LOGIN_PATH)
    })
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={busy}
      onClick={signOut}
      className={cn(outlineButton, "gap-2", className)}
    >
      {busy ? (
        <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
      ) : (
        <LogOut className="size-5 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
      )}
      {busy ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
    </Button>
  )
}
