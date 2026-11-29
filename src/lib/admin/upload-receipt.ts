// Browser side of an expense receipt upload. Photos are shrunk like product photos; PDFs are
// sent as they are. Returns the stored path. Throws an Error whose message is shown to the admin.

import type { ActionResult } from "@/lib/admin/result"
import type { SignedUpload } from "@/lib/admin/storage"
import { compressImage } from "@/lib/admin/upload-image"
import { uploadFile } from "@/components/order/upload-file"

export async function uploadReceipt(
  file: File,
  sign: (type: string) => Promise<ActionResult<SignedUpload>>
): Promise<string> {
  let body: Blob = file
  if (file.type !== "application/pdf") {
    body = await compressImage(file, { maxEdge: 2000, quality: 0.85 }).catch(() => {
      throw new Error("تعذّرت قراءة الصورة. اختاري صورة بصيغة JPG أو PNG أو ملف PDF.")
    })
  }

  const signed = await sign(body.type).catch(() => null)
  if (!signed?.ok) {
    throw new Error(signed?.error ?? "تعذّر رفع الوصل. تحققي من اتصال الإنترنت.")
  }

  const sent = await uploadFile(
    signed.data.url,
    new File([body], "receipt", { type: body.type }),
    body.type,
    () => {}
  )
  if (!sent) throw new Error("تعذّر رفع الوصل. تحققي من اتصال الإنترنت.")
  return signed.data.path
}
