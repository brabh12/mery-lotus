import "server-only"

import { randomUUID } from "node:crypto"

import { ActionError, type AdminContext } from "@/lib/admin/action"
import { uploadExtension } from "@/lib/uploads"

// Admin uploads: the action signs one upload URL, the browser sends the file straight to
// Storage (no Server Action body limit), then a second action records the path.
// Storage policies still require an admin session.

export type Bucket = "product-images" | "order-uploads" | "receipts"
export type SignedUpload = { path: string; url: string }

type Supabase = AdminContext["supabase"]

export async function createSignedUpload(
  supabase: Supabase,
  bucket: Bucket,
  folder: string,
  type: string
): Promise<SignedUpload> {
  const extension = uploadExtension(type)
  if (!extension) throw new ActionError("نوع الملف غير مدعوم.")

  const path = `${folder}/${randomUUID()}.${extension}`
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path)
  if (error) throw error
  return { path, url: data.signedUrl }
}

// Never record a path the file did not reach. `path` must be inside `folder`.
export async function assertUploaded(
  supabase: Supabase,
  bucket: Bucket,
  folder: string,
  path: string
) {
  const name = path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : ""
  if (!name || name.includes("/")) throw new ActionError("مسار الملف غير صالح.")

  const { data, error } = await supabase.storage.from(bucket).list(folder, { search: name })
  if (error) throw error
  if (!data.some((file) => file.name === name)) {
    throw new ActionError("لم يكتمل رفع الملف. أعيدي المحاولة.")
  }
}

// Call after the row is gone. A file left behind costs only space, so this never throws.
export async function removeFiles(supabase: Supabase, bucket: Bucket, paths: string[]) {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(bucket).remove(paths)
  if (error) console.error(`could not remove files from ${bucket}`, paths, error)
}
