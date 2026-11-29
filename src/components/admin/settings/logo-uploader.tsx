"use client"

import { CircleAlert, ImagePlus, LoaderCircle, Trash2 } from "lucide-react"
import Image from "next/image"
import { useState } from "react"
import { toast } from "sonner"

import { createLogoUpload, removeLogo, setLogo } from "@/app/admin/settings/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { LotusMark } from "@/components/lotus-mark"
import { uploadImage } from "@/lib/admin/upload-image"
import { productImageUrl } from "@/lib/product-image"

export function LogoUploader({ path }: { path: string | null }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = progress !== null

  async function send(file: File) {
    setError(null)
    setProgress(0)
    try {
      const stored = await uploadImage(file, (type) => createLogoUpload({ type }), setProgress, {
        maxEdge: 800,
        quality: 0.92,
        keepTransparency: true,
      })
      const result = await setLogo({ path: stored })
      if (!result.ok) throw new Error(result.error)
      toast.success("حُفظ الشعار")
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : ""
      setError(/[؀-ۿ]/.test(message) ? message : "تعذّر رفع الصورة. تحققي من اتصال الإنترنت.")
    } finally {
      setProgress(null)
    }
  }

  return (
    <section aria-labelledby="logo-title" className="rounded-2xl border bg-card p-4">
      <h2 id="logo-title" className="text-sm font-medium">الشعار</h2>
      <div className="mt-3 flex items-center gap-4">
        <span className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-muted">
          {path ? (
            <Image src={productImageUrl(path)} alt="شعار المتجر الحالي" fill sizes="96px" className="object-contain" />
          ) : (
            <LotusMark className="absolute inset-0 m-auto size-14" />
          )}
        </span>
        <div className="flex flex-col items-start gap-2">
          <label
            aria-disabled={busy}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-4 font-medium transition-colors hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring aria-disabled:pointer-events-none aria-disabled:opacity-60"
          >
            {busy ? (
              <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
            ) : (
              <ImagePlus className="size-5" strokeWidth={1.75} aria-hidden />
            )}
            <span aria-live="polite">
              {busy ? "جارٍ الرفع…" : path ? "تغيير الشعار" : "رفع الشعار"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                if (file) void send(file)
              }}
            />
          </label>
          {path ? (
            <ConfirmButton
              title="حذف الشعار؟"
              description="يعود رمز اللوتس مكانه."
              action={removeLogo}
              success="حُذف الشعار"
              className={dangerTrigger}
              disabled={busy}
            >
              <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
              حذف
            </ConfirmButton>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert className="mt-1 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : null}
    </section>
  )
}
