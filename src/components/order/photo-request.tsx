"use client"

// Photo request (طلب بالصورة): the customer sends 1-3 pictures of a product she saw (an Instagram
// screenshot, a photo) with a short description, and the shop prices it later. The files stay in
// memory and are uploaded after the order is created; only the description is in the draft.
import { ChevronRight, ImageIcon, ImagePlus, Pencil, Trash2, TriangleAlert, X } from "lucide-react"
import { useId, useRef, useState } from "react"

import { FieldMessage } from "@/components/field-message"
import { SheetFrame } from "@/components/order/sheet-frame"
import { focusRing, primaryButton, textArea, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { MESSAGES, PHOTO_DESCRIPTION_MAX, photoRequestSchema } from "@/lib/schemas/order"
import {
  ACCEPT_BY_KIND,
  isAllowedUploadType,
  MAX_REQUEST_PHOTOS,
  MAX_UPLOAD_BYTES,
  uploadMimeType,
} from "@/lib/uploads"
import { cn } from "@/lib/utils"

export const PHOTO_REQUEST_NAME = "طلب بالصورة"

const NO_PHOTO = "أرفقي صورة واحدة على الأقل."
const PHOTOS_LOST = "أعيدي إرفاق صور طلبكِ، فالصور لا تُحفظ عند إغلاق الصفحة."

export type PhotoRequestErrors = { description?: string; photos?: string }

export function countPhotos(count: number): string {
  if (count === 0) return "لم تُرفق صور بعد"
  if (count === 1) return "صورة واحدة"
  if (count === 2) return "صورتان"
  return `${count} صور`
}

// The same rules as the order schema, plus at least one picture.
export function photoRequestErrors(description: string, photos: File[]): PhotoRequestErrors {
  const errors: PhotoRequestErrors = {}
  const parsed = photoRequestSchema.safeParse({ description })
  if (!parsed.success) errors.description = parsed.error.issues[0]?.message ?? MESSAGES.photoDescription
  if (photos.length === 0) errors.photos = NO_PHOTO
  return errors
}

const PREVIEWABLE = /^image\/(jpeg|png|webp)$/

// A picture from the phone, drawn from a local object URL (iPhone HEIC files get an icon).
export function LocalPhoto({ file, className }: { file: File; className?: string }) {
  if (!PREVIEWABLE.test(file.type)) {
    return (
      <span className={cn("flex items-center justify-center bg-muted", className)}>
        <ImageIcon aria-hidden className="size-6 text-muted-foreground" />
      </span>
    )
  }
  return (
    // A local object URL: next/image cannot optimise it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt=""
      className={cn("object-cover", className)}
      ref={(element) => {
        if (!element) return
        const url = URL.createObjectURL(file)
        element.src = url
        return () => URL.revokeObjectURL(url)
      }}
    />
  )
}

export function PhotoStrip({ photos, size = "size-12" }: { photos: File[]; size?: string }) {
  if (photos.length === 0) return null
  return (
    <ul className="flex gap-2" aria-label={countPhotos(photos.length)}>
      {photos.map((file, index) => (
        <li key={`${file.name}-${index}`}>
          <LocalPhoto file={file} className={cn(size, "rounded-md border")} />
        </li>
      ))}
    </ul>
  )
}

// Up to MAX_REQUEST_PHOTOS pictures, each with a preview and a remove button.
function PhotoPicker({
  id,
  photos,
  error,
  onChange,
}: {
  id: string
  photos: File[]
  error?: string
  onChange: (photos: File[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  // A message belongs to the photos it was about: any later change of the list retires it.
  const [problem, setProblem] = useState<{ message: string; for: File[] } | null>(null)
  const room = MAX_REQUEST_PHOTOS - photos.length
  const shownProblem = problem?.for === photos ? problem.message : null

  function pick(list: FileList | null) {
    if (!list || list.length === 0) return
    const valid: File[] = []
    let message: string | null = null
    for (const file of Array.from(list)) {
      if (!isAllowedUploadType("request_photo", uploadMimeType(file))) {
        message = "نوع الملف غير مدعوم. اختاري صورة."
      } else if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
        message = "حجم الملف يتجاوز 10 ميغابايت. اختاري ملفاً أصغر."
      } else {
        valid.push(file)
      }
    }
    if (valid.length > room) {
      message =
        room === 1
          ? "أُضيفت صورة واحدة فقط: يمكنكِ إرفاق 3 صور على الأكثر."
          : room === 2
            ? "أُضيفت أول صورتين فقط: يمكنكِ إرفاق 3 صور على الأكثر."
            : room > 2
              ? "أُضيفت أول 3 صور فقط."
              : "يمكنكِ إرفاق 3 صور على الأكثر."
    }
    const next = room > 0 && valid.length > 0 ? [...photos, ...valid.slice(0, room)] : photos
    setProblem(message ? { message, for: next } : null)
    if (next !== photos) onChange(next)
  }

  function remove(index: number) {
    setProblem(null)
    onChange(photos.filter((_, i) => i !== index))
    // The removed button is gone: keep the focus in the picker.
    requestAnimationFrame(() => add.current?.focus())
  }

  return (
    <div
      id={id}
      tabIndex={-1}
      className="flex flex-col gap-2 outline-none"
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-help`}
    >
      <p id={`${id}-label`} className="text-sm font-medium">
        صور المنتج
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT_BY_KIND.request_photo}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          pick(event.target.files)
          event.target.value = ""
        }}
      />
      <ul className="flex flex-wrap gap-3">
        {photos.map((file, index) => (
          <li key={`${file.name}-${file.size}-${index}`} className="relative">
            <LocalPhoto file={file} className="size-24 rounded-xl border" />
            <button
              type="button"
              className={`absolute -end-2 -top-2 flex size-11 items-center justify-center rounded-full outline-none ${focusRing}`}
              onClick={() => remove(index)}
            >
              <span className="flex size-7 items-center justify-center rounded-full border bg-card shadow-sm">
                <X aria-hidden className="size-4" />
              </span>
              <span className="sr-only">
                إزالة الصورة <bdi dir="ltr">{index + 1}</bdi>
              </span>
            </button>
          </li>
        ))}
        {room > 0 && (
          <li>
            <button
              ref={add}
              type="button"
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(
                "flex size-24 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-card text-sm font-medium text-primary outline-none hover:bg-accent",
                error && "border-destructive",
                focusRing
              )}
              onClick={() => input.current?.click()}
            >
              <ImagePlus aria-hidden className="size-6" />
              إضافة صورة
            </button>
          </li>
        )}
      </ul>
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        حتى <bdi dir="ltr">3</bdi> صور: لقطة شاشة من إنستغرام أو صورة من هاتفكِ.
      </p>
      <FieldMessage id={`${id}-error`}>{shownProblem ?? error}</FieldMessage>
    </div>
  )
}

// Pictures + description. Used inline when the form offers photos only, and in the sheet.
export function PhotoRequestFields({
  idPrefix,
  description,
  photos,
  errors,
  onDescription,
  onPhotos,
}: {
  idPrefix: string
  description: string
  photos: File[]
  errors: PhotoRequestErrors
  onDescription: (value: string) => void
  onPhotos: (photos: File[]) => void
}) {
  const descriptionId = `${idPrefix}-description`
  return (
    <div className="flex flex-col gap-5">
      <PhotoPicker id={`${idPrefix}-photos`} photos={photos} error={errors.photos} onChange={onPhotos} />
      <div className="flex flex-col gap-2">
        <label htmlFor={descriptionId} className="text-sm font-medium">
          وصف الطلب
        </label>
        <Textarea
          id={descriptionId}
          rows={3}
          maxLength={PHOTO_DESCRIPTION_MAX}
          value={description}
          aria-invalid={!!errors.description}
          aria-describedby={`${descriptionId}-help${errors.description ? ` ${descriptionId}-error` : ""}`}
          className={textArea}
          onChange={(event) => onDescription(event.target.value)}
        />
        <p id={`${descriptionId}-help`} className="text-sm text-muted-foreground">
          صفي ما تريدين: اللون، الرائحة، عدد القطع، أو أي تفصيل يهمّكِ.
        </p>
        <FieldMessage id={`${descriptionId}-error`}>{errors.description}</FieldMessage>
      </div>
    </div>
  )
}

// Moves the focus to the first field with an error.
export function focusFirstError(idPrefix: string, errors: PhotoRequestErrors) {
  const target = errors.photos
    ? document.getElementById(`${idPrefix}-photos`)
    : errors.description
      ? document.getElementById(`${idPrefix}-description`)
      : null
  target?.scrollIntoView({ block: "center" })
  target?.focus({ preventScroll: true })
}

// Adding or editing the photo request while the catalog is shown.
export function PhotoRequestSheet({
  open,
  editing,
  description: savedDescription,
  photos: savedPhotos,
  onClose,
  onSave,
}: {
  open: boolean
  editing: boolean
  description: string
  photos: File[]
  onClose: () => void
  onSave: (request: { description: string; photos: File[] }) => void
}) {
  const [description, setDescription] = useState(savedDescription)
  const [photos, setPhotos] = useState(savedPhotos)
  const [errors, setErrors] = useState<PhotoRequestErrors>(() =>
    editing && savedPhotos.length === 0 ? { photos: PHOTOS_LOST } : {}
  )
  const prefix = useId()

  function save() {
    const found = photoRequestErrors(description, photos)
    setErrors(found)
    if (found.photos || found.description) return focusFirstError(prefix, found)
    onSave({ description: description.trim(), photos })
  }

  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      title={PHOTO_REQUEST_NAME}
      footer={
        <Button type="button" className={`${primaryButton} w-full`} onClick={save}>
          {editing ? "حفظ التعديلات" : "إضافة إلى الطلبية"}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-muted-foreground">
          أعجبكِ منتج على صفحتنا أو في مكان آخر؟ أرسلي صورته مع وصف قصير، ونرسل لكِ سعره قبل
          التحضير.
        </p>
        <PhotoRequestFields
          idPrefix={prefix}
          description={description}
          photos={photos}
          errors={errors}
          onDescription={(value) => {
            setDescription(value)
            setErrors((current) => ({ ...current, description: undefined }))
          }}
          onPhotos={(next) => {
            setPhotos(next)
            setErrors((current) => ({ ...current, photos: undefined }))
          }}
        />
      </div>
    </SheetFrame>
  )
}

// Step 1 with the catalog: the way in to a photo request, then its state.
export function PhotoRequestCard({
  request,
  photos,
  onOpen,
  onRemove,
}: {
  request: { description: string } | null
  photos: File[]
  onOpen: () => void
  onRemove: () => void
}) {
  if (!request) {
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className={`flex min-h-16 w-full items-center gap-3 rounded-xl border bg-card p-3 text-start outline-none hover:bg-accent ${focusRing}`}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <ImagePlus aria-hidden className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">أعجبكِ منتج؟</span>
          <span className="text-sm text-muted-foreground">أرسلي صورته ونرسل لكِ سعره.</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" />
      </button>
    )
  }

  const lost = photos.length === 0
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-xl border p-3",
        lost ? "border-warning bg-warning-soft text-warning-soft-foreground" : "bg-card"
      )}
    >
      <div className="flex items-start gap-3">
        {lost ? (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-card">
            <TriangleAlert aria-hidden className="size-5" />
          </span>
        ) : (
          <LocalPhoto file={photos[0]} className="size-12 shrink-0 rounded-md border" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {PHOTO_REQUEST_NAME}
            {!lost && (
              <span className="font-normal text-muted-foreground"> · {countPhotos(photos.length)}</span>
            )}
          </p>
          <p className={cn("line-clamp-2 text-sm break-words", !lost && "text-muted-foreground")}>
            {lost ? PHOTOS_LOST : request.description}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-1">
        <button type="button" aria-haspopup="dialog" className={textButton} onClick={onOpen}>
          {lost ? <ImagePlus aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
          {lost ? "إرفاق الصور" : "تعديل"}
        </button>
        <button
          type="button"
          aria-label={`حذف ${PHOTO_REQUEST_NAME}`}
          className={`flex size-11 items-center justify-center rounded-lg text-destructive outline-none hover:bg-destructive-soft ${focusRing}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  )
}
