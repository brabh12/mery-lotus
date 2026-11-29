"use client"

import { ArrowLeft, ArrowRight, CircleAlert, ImagePlus, Trash2, X } from "lucide-react"
import Image from "next/image"
import { useRef, useState } from "react"

import {
  addProductImage,
  createProductImageUpload,
  deleteProductImage,
  reorderProductImages,
} from "@/app/admin/products/actions"
import { ConfirmButton } from "@/components/admin/forms/confirm-button"
import { useReorder } from "@/components/admin/forms/sortable"
import { focusRing } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { uploadImage } from "@/lib/admin/upload-image"
import { productImageUrl } from "@/lib/product-image"
import { MAX_PRODUCT_IMAGES } from "@/lib/schemas/catalog"
import { cn } from "@/lib/utils"

type Photo = { id: string; path: string }
type Upload = { key: number; file: File; progress: number; error?: string }

const iconButton = cn("size-11 aria-disabled:opacity-40", focusRing)

export function ImageManager({ productId, images }: { productId: string; images: Photo[] }) {
  const { ordered, move, announcement } = useReorder(images, (ids) => reorderProductImages({ ids }))
  const [uploads, setUploads] = useState<Upload[]>([])
  const nextKey = useRef(0)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const waiting = uploads.filter((upload) => !upload.error).length
  const room = MAX_PRODUCT_IMAGES - ordered.length - waiting

  const patch = (key: number, change: Partial<Upload>) =>
    setUploads((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item)))
  const drop = (key: number) => setUploads((list) => list.filter((item) => item.key !== key))

  async function send({ key, file }: Upload) {
    try {
      const path = await uploadImage(
        file,
        (type) => createProductImageUpload({ productId, type }),
        (progress) => patch(key, { progress })
      )
      const result = await addProductImage({ productId, path })
      if (!result.ok) throw new Error(result.error)
      drop(key)
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      // Browser network errors are in English; ours are in Arabic.
      patch(key, { error: /[؀-ۿ]/.test(message) ? message : "تعذّر رفع الصورة. تحققي من اتصال الإنترنت." })
    }
  }

  // One photo at a time: kinder to a phone connection, and they keep the order picked.
  const enqueue = (upload: Upload) => {
    queue.current = queue.current.then(() => send(upload))
  }

  function pick(files: FileList | null) {
    const picked = Array.from(files ?? []).slice(0, Math.max(room, 0))
    const added = picked.map((file) => ({ key: nextKey.current++, file, progress: 0 }))
    setUploads((list) => [...list, ...added])
    added.forEach(enqueue)
  }

  return (
    <section id="photos" aria-labelledby="photos-title" className="scroll-mt-4">
      <h2 id="photos-title" className="text-lg font-semibold">الصور</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        الصورة الأولى هي التي تظهر على بطاقة المنتج. تُحفظ الصور فور رفعها، حتى {MAX_PRODUCT_IMAGES} صور.
      </p>
      <p role="status" className="sr-only">{announcement}</p>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ordered.map((photo, index) => (
          <li key={photo.id} className="overflow-hidden rounded-2xl border bg-card">
            <div className="relative aspect-[4/5] bg-muted">
              <Image
                src={productImageUrl(photo.path)}
                alt={`الصورة ${index + 1}`}
                fill
                sizes="(min-width: 640px) 220px, 50vw"
                className="object-cover"
              />
              {index === 0 ? (
                <span className="absolute start-2 top-2 rounded-full bg-card px-2.5 py-1 text-xs font-medium">الرئيسية</span>
              ) : null}
            </div>
            <div className="flex items-center justify-between p-1">
              {/* Earlier is to the right in Arabic. */}
              <Button type="button" variant="ghost" size="icon" className={iconButton} aria-label={`تقديم الصورة ${index + 1}`} aria-disabled={index === 0} onClick={() => move(index, -1, "الصورة")}>
                <ArrowRight className="size-5" strokeWidth={1.75} aria-hidden />
              </Button>
              <Button type="button" variant="ghost" size="icon" className={iconButton} aria-label={`تأخير الصورة ${index + 1}`} aria-disabled={index === ordered.length - 1} onClick={() => move(index, 1, "الصورة")}>
                <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
              </Button>
              <ConfirmButton
                title="حذف هذه الصورة؟"
                description="ستختفي من نموذج الطلب."
                action={() => deleteProductImage({ id: photo.id })}
                success="حُذفت الصورة"
                size="icon"
                className={cn(iconButton, "text-destructive hover:bg-destructive-soft")}
                aria-label={`حذف الصورة ${index + 1}`}
              >
                <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
              </ConfirmButton>
            </div>
          </li>
        ))}

        {uploads.map((upload) => (
          <li key={upload.key} className="flex aspect-[4/5] flex-col items-center justify-center gap-3 rounded-2xl border bg-muted p-3 text-center text-sm">
            <bdi className="line-clamp-2 break-all text-muted-foreground" dir="ltr">{upload.file.name}</bdi>
            {upload.error ? (
              <>
                <p role="alert" className="flex items-start gap-1.5 text-destructive">
                  <CircleAlert className="mt-1 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {upload.error}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className={cn("h-11 border-input bg-card px-3", focusRing)}
                    onClick={() => {
                      patch(upload.key, { error: undefined, progress: 0 })
                      enqueue(upload)
                    }}
                  >
                    إعادة المحاولة
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className={iconButton} aria-label="إزالة" onClick={() => drop(upload.key)}>
                    <X className="size-5" strokeWidth={1.75} aria-hidden />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <progress
                  value={upload.progress}
                  max={1}
                  aria-label="تقدّم رفع الصورة"
                  className="h-1.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-card [&::-webkit-progress-value]:bg-primary"
                />
                <span>جارٍ الرفع…</span>
              </>
            )}
          </li>
        ))}

        {room > 0 ? (
          <li>
            <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-input bg-card p-3 text-center font-medium text-primary transition-colors hover:bg-accent hover:text-accent-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
              <ImagePlus className="size-7" strokeWidth={1.75} aria-hidden />
              إضافة صور
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(event) => {
                  pick(event.target.files)
                  event.target.value = "" // the same photo can be picked again
                }}
              />
            </label>
          </li>
        ) : null}
      </ul>
    </section>
  )
}
