// Customer uploads on the public order form. The order-uploads bucket enforces the same size
// and types (supabase/migrations/..._storage.sql); these checks give a clear message earlier.

export const UPLOAD_BUCKET = "order-uploads"
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

// request_photo: the pictures of a photo request (a product seen on Instagram or elsewhere).
export const UPLOAD_KINDS = ["deposit_receipt", "reference", "request_photo"] as const
export type UploadKind = (typeof UPLOAD_KINDS)[number]

// Files of each kind one order may carry. The server action enforces it when signing uploads.
export const MAX_REQUEST_PHOTOS = 3
export const UPLOAD_LIMITS: Record<UploadKind, number> = {
  deposit_receipt: 1,
  reference: 1,
  request_photo: MAX_REQUEST_PHOTOS,
}
export const MAX_UPLOADS_PER_ORDER = Object.values(UPLOAD_LIMITS).reduce((a, b) => a + b, 0)

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
}

const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
}

const IMAGES = "image/jpeg,image/png,image/webp,image/heic,image/heif"

// A receipt may be a screenshot, a photo or a PDF; the others are always pictures.
export const ACCEPT_BY_KIND: Record<UploadKind, string> = {
  deposit_receipt: `${IMAGES},application/pdf`,
  reference: IMAGES,
  request_photo: IMAGES,
}

export function isAllowedUploadType(kind: UploadKind, type: string): boolean {
  return ACCEPT_BY_KIND[kind].split(",").includes(type)
}

// Some phone browsers leave `type` empty (often for HEIC), so fall back to the file name.
export function uploadMimeType(file: { name: string; type: string }): string {
  if (file.type) return file.type
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  return TYPE_BY_EXTENSION[extension] ?? ""
}

export function uploadExtension(type: string): string | null {
  return EXTENSION_BY_TYPE[type] ?? null
}
