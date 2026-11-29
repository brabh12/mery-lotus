// Browser side of an admin image upload: shrink the photo, ask for a signed URL, send it.

import type { ActionResult } from "@/lib/admin/result"
import type { SignedUpload } from "@/lib/admin/storage"
import { uploadFile } from "@/components/order/upload-file"

type Compression = {
  maxEdge?: number
  quality?: number
  keepTransparency?: boolean // logos
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

// Phone photos are several megabytes. Returns a WebP, or JPEG / PNG where the browser cannot
// write WebP (Safari). Throws when the browser cannot read the picture (for example HEIC).
export async function compressImage(
  file: Blob,
  { maxEdge = 1600, quality = 0.82, keepTransparency = false }: Compression = {}
): Promise<Blob> {
  const source = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = source
    await image.decode() // applies the photo's EXIF rotation

    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error("no 2d context")

    const draw = (background?: string) => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (background) {
        context.fillStyle = background
        context.fillRect(0, 0, canvas.width, canvas.height)
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
    }

    draw()
    let blob = await encode(canvas, "image/webp", quality)
    if (blob?.type !== "image/webp") {
      if (keepTransparency) {
        blob = await encode(canvas, "image/png", quality)
      } else {
        draw("white") // JPEG has no transparency
        blob = await encode(canvas, "image/jpeg", quality)
      }
    }
    if (!blob) throw new Error("could not encode the picture")
    return blob
  } finally {
    URL.revokeObjectURL(source)
  }
}

// Returns the stored path. Throws an Error whose message can be shown to the admin.
export async function uploadImage(
  file: File,
  sign: (type: string) => Promise<ActionResult<SignedUpload>>,
  onProgress: (fraction: number) => void,
  compression?: Compression
): Promise<string> {
  const blob = await compressImage(file, compression).catch(() => {
    throw new Error("تعذّرت قراءة الصورة. اختاري صورة بصيغة JPG أو PNG.")
  })

  const signed = await sign(blob.type).catch(() => null)
  if (!signed?.ok) {
    throw new Error(signed?.error ?? "تعذّر رفع الصورة. تحققي من اتصال الإنترنت.")
  }

  const body = new File([blob], "photo", { type: blob.type })
  const sent = await uploadFile(signed.data.url, body, blob.type, onProgress)
  if (!sent) throw new Error("تعذّر رفع الصورة. تحققي من اتصال الإنترنت.")
  return signed.data.path
}
