"use client"

import { Check, Copy } from "lucide-react"
import { useRef, useState } from "react"

import { textButton } from "@/components/order/ui"

// Pointed towards the reading start (right), like the tag tied to a wrapped gift.
const TAG_SHAPE =
  "[clip-path:polygon(0_0,calc(100%-2.25rem)_0,100%_50%,calc(100%-2.25rem)_100%,0_100%)]"

export function ReferenceTag({ reference }: { reference: string }) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const text = useRef<HTMLElement>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference)
      setCopied(true)
    } catch {
      // Some in-app browsers block the clipboard: select the text so it can be copied by hand.
      if (text.current) window.getSelection()?.selectAllChildren(text.current)
      setCopied(false)
    }
  }

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-1">
      <div className={`w-full rounded-s-none bg-rose p-px ${TAG_SHAPE}`}>
        <div className={`relative flex flex-col items-center bg-card py-3 ps-9 pe-12 ${TAG_SHAPE}`}>
          <span
            aria-hidden
            className="absolute top-1/2 start-6 size-3 -translate-y-1/2 rounded-full border border-rose bg-background"
          />
          <span className="text-sm text-muted-foreground">رقم الطلبية</span>
          <bdi ref={text} dir="ltr" className="select-all text-2xl font-semibold tabular-nums">
            {reference}
          </bdi>
        </div>
      </div>
      <button type="button" className={textButton} onClick={copy}>
        {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
        {copied ? "تم النسخ" : "نسخ الرقم"}
      </button>
      <p role="status" className="text-sm text-muted-foreground">
        {copied === false ? "تعذّر النسخ التلقائي، انسخي الرقم المحدّد." : ""}
      </p>
    </div>
  )
}
