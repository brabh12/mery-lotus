"use client"

import { CircleAlert, FileText, Upload, X } from "lucide-react"
import { useId, useRef, useState } from "react"

import { focusRing, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import {
  ACCEPT_BY_KIND,
  isAllowedUploadType,
  MAX_UPLOAD_BYTES,
  uploadMimeType,
  type UploadKind,
} from "@/lib/uploads"

// Picks one file and keeps it in memory; it is sent after the order is created.
export function FileUpload({
  kind,
  label,
  help,
  file,
  onChange,
}: {
  kind: UploadKind
  label: string
  help: string
  file: File | null
  onChange: (file: File | null) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const previewable = file && /^image\/(jpeg|png|webp)$/.test(file.type)

  function pick(next: File | undefined) {
    if (!next) return
    if (!isAllowedUploadType(kind, uploadMimeType(next))) {
      setError(
        kind === "deposit_receipt"
          ? "نوع الملف غير مدعوم. اختاري صورة أو ملف PDF."
          : "نوع الملف غير مدعوم. اختاري صورة."
      )
    } else if (next.size > MAX_UPLOAD_BYTES || next.size === 0) {
      setError("حجم الملف يتجاوز 10 ميغابايت. اختاري ملفاً أصغر.")
    } else {
      setError(null)
      onChange(next)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label} <span className="font-normal">(اختياري)</span>
      </p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_BY_KIND[kind]}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          pick(event.target.files?.[0])
          event.target.value = ""
        }}
      />
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border bg-card p-2">
          {previewable ? (
            // A local object URL: next/image cannot optimise it.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              className="size-14 shrink-0 rounded-md object-cover"
              ref={(element) => {
                if (!element) return
                const url = URL.createObjectURL(file)
                element.src = url
                return () => URL.revokeObjectURL(url)
              }}
            />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted">
              <FileText aria-hidden className="size-6" />
            </span>
          )}
          <span className="min-w-0 flex-1 text-sm text-foreground">
            <bdi dir="ltr" className="block truncate">
              {file.name}
            </bdi>
          </span>
          <button
            type="button"
            className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground outline-none hover:bg-accent ${focusRing}`}
            onClick={() => onChange(null)}
          >
            <X aria-hidden className="size-5" />
            <span className="sr-only">إزالة الملف</span>
          </button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={`${outlineButton} w-full text-foreground`}
          aria-describedby={`${id}-label ${id}-help`}
          onClick={() => input.current?.click()}
        >
          <Upload aria-hidden />
          {kind === "deposit_receipt" ? "اختيار صورة أو ملف" : "اختيار صورة"}
        </Button>
      )}
      <p id={`${id}-help`} className="text-sm">
        {help}
      </p>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
