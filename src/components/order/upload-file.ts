// Sends one file to a signed upload URL with progress. Plain XHR instead of supabase-js, which
// would add its whole client to the order page. The body matches storage-js uploadToSignedUrl.
export function uploadFile(
  url: string,
  file: File,
  type: string,
  onProgress: (fraction: number) => void
): Promise<boolean> {
  return new Promise((resolve) => {
    const body = new FormData()
    body.append("cacheControl", "3600")
    // Re-wrapped so the type is set even when the phone reported none.
    body.append("", new Blob([file], { type }), file.name)

    const request = new XMLHttpRequest()
    request.open("PUT", url)
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    request.setRequestHeader("apikey", key)
    request.setRequestHeader("authorization", `Bearer ${key}`)
    request.setRequestHeader("x-upsert", "false")
    request.timeout = 120_000
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total)
    }
    request.onload = () => resolve(request.status >= 200 && request.status < 300)
    request.onerror = request.ontimeout = request.onabort = () => resolve(false)
    request.send(body)
  })
}
