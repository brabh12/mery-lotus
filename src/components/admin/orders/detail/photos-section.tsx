"use client"

// Photos and receipts of an order. The bucket is private: previews use short-lived signed URLs
// and files go straight from the phone to storage through a signed upload URL.
import { FileText, ImagePlus, LoaderCircle, Trash2 } from "lucide-react"
import { useLayoutEffect, useRef, useState } from "react"

import {
  confirmPhotoUpload,
  removePhoto,
  requestPhotoUpload,
} from "@/app/admin/orders/actions"
import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Section } from "@/components/admin/orders/detail/section"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { FieldMessage } from "@/components/field-message"
import { uploadFile } from "@/components/order/upload-file"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { ATTACHMENT_KINDS, isAttachmentKind, type AttachmentKind } from "@/lib/orders/status"
import type { OrderAttachment } from "@/lib/orders/types"
import { ACCEPT_BY_KIND, MAX_UPLOAD_BYTES, uploadMimeType } from "@/lib/uploads"
import { cn } from "@/lib/utils"

// Formats a browser can draw (iPhone HEIC files and PDFs get an icon and a link).
const PREVIEW = /\.(jpe?g|png|webp)$/i

export function PhotosSection({ attachments }: { attachments: OrderAttachment[] }) {
  const { pending, mutate } = useMutation()
  const [kind, setKind] = useState<AttachmentKind>("photo")
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<OrderAttachment | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => () => setRemoving(null), [])

  async function upload(file: File) {
    setError(null)
    const type = uploadMimeType(file)
    if (!ACCEPT_BY_KIND.deposit_receipt.split(",").includes(type)) {
      return setError("اختاري صورة أو ملف PDF.")
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return setError("حجم الملف يجب ألا يتجاوز 10 ميغابايت.")
    }

    // One confirmation (if the order is delivered) covers the whole upload.
    await mutate(async (guarded) => {
      setProgress(0)
      try {
        const target = await requestPhotoUpload({ ...guarded, type, size: file.size })
        if (!target.ok) return target
        const sent = await uploadFile(target.data.url, file, type, setProgress)
        if (!sent) return { ok: false as const, error: "upload" as const }
        return await confirmPhotoUpload({ ...guarded, kind, path: target.data.path })
      } finally {
        setProgress(null)
      }
    }, "أُضيف الملف")
  }

  async function remove(attachment: OrderAttachment) {
    setRemoving(null)
    await mutate(
      (guarded) => removePhoto({ ...guarded, attachmentId: attachment.id }),
      "حُذف الملف"
    )
  }

  return (
    <Section title="الصور والوصولات">
      {attachments.length === 0 ? (
        <p className="text-muted-foreground">لا توجد ملفات بعد.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {attachments.map((attachment) => {
            const label = isAttachmentKind(attachment.kind)
              ? ATTACHMENT_KINDS[attachment.kind]
              : "ملف"
            const day = formatDate(attachment.created_at, "d MMMM")
            const preview = attachment.url && PREVIEW.test(attachment.path)
            return (
              <li key={attachment.id} className="flex flex-col">
                <a
                  href={attachment.url ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!attachment.url}
                  className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-muted"
                >
                  {preview ? (
                    // A signed URL of a private file: next/image would cache it publicly.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={attachment.url!}
                      alt={`${label}، ${day}`}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="flex flex-col items-center gap-2 p-2 text-center text-sm">
                      <FileText aria-hidden className="size-8" strokeWidth={1.5} />
                      {attachment.url ? "فتح الملف" : "تعذّر عرض الملف"}
                    </span>
                  )}
                </a>
                <div className="flex items-center justify-between gap-1">
                  <span className="min-w-0 text-sm">
                    {label}
                    <span className="block text-xs text-muted-foreground">{day}</span>
                  </span>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setRemoving(attachment)}
                    aria-label={`حذف ${label}، ${day}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive-soft hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-col gap-3 border-t pt-4">
        <ChoiceChips
          name="attachment-kind"
          legend="نوع الملف الجديد"
          value={kind}
          onChange={setKind}
          options={(Object.keys(ATTACHMENT_KINDS) as AttachmentKind[]).map((value) => ({
            value,
            label: ATTACHMENT_KINDS[value],
          }))}
        />
        <input
          ref={input}
          type="file"
          accept={ACCEPT_BY_KIND.deposit_receipt}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = "" // the same file can be chosen again
            if (file) void upload(file)
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          className={cn(outlineButton, "gap-2")}
          onClick={() => input.current?.click()}
        >
          {pending && progress !== null ? (
            <LoaderCircle aria-hidden className="size-5 animate-spin" strokeWidth={1.75} />
          ) : (
            <ImagePlus aria-hidden className="size-5" strokeWidth={1.75} />
          )}
          {progress !== null ? (
            <span>
              جارٍ الرفع… <bdi dir="ltr">{formatNumber(Math.round(progress * 100))}%</bdi>
            </span>
          ) : (
            "إضافة ملف"
          )}
        </Button>
        {error && (
          <div role="alert">
            <FieldMessage>{error}</FieldMessage>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={removing !== null}
        title="حذف الملف"
        description="يُحذف الملف نهائياً من الطلبية."
        confirmLabel="حذف الملف"
        destructive
        onConfirm={() => removing && remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </Section>
  )
}
