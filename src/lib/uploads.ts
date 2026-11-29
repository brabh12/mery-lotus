// Customer uploads on the public order form. The order-uploads bucket enforces the same size
// and types (supabase/migrations/..._storage.sql); these checks give a clear message earlier.

export const UPLOAD_BUCKET = "order-uploads"
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export const UPLOAD_KINDS = ["deposit_receipt", "reference"] as const
export type UploadKind = (typeof UPLOAD_KINDS)[number]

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

// A receipt may be a screenshot, a photo or a PDF; a reference is always a picture.
export const ACCEPT_BY_KIND: Record<UploadKind, string> = {
  deposit_receipt: "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf",
  reference: "image/jpeg,image/png,image/webp,image/heic,image/heif",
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
