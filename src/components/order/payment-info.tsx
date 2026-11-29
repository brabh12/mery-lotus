"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { textButton } from "@/components/order/ui"

// A run of six digits or more, possibly typed in groups: an account number worth copying.
const ACCOUNT = /\d(?:[  ]?\d){5,}/

// The shop's payment text, line by line, each account number with its own copy button.
export function PaymentInfo({ text }: { text: string }) {
  const [copied, setCopied] = useState<number | null>(null)

  async function copy(line: number, number: string) {
    try {
      await navigator.clipboard.writeText(number)
      setCopied(line)
      toast.success("نُسخ الرقم")
    } catch {
      // Some in-app browsers block the clipboard.
      toast.error("تعذّر النسخ. اضغطي مطوّلاً على الرقم لنسخه.")
    }
  }

  return (
    <div className="flex flex-col">
      {text.split("\n").map((line, index) => {
        const number = ACCOUNT.exec(line)?.[0].replace(/\D/g, "")
        if (!line.trim()) return <span key={index} className="h-2" />
        return (
          <div key={index} className="flex flex-wrap items-center justify-between gap-x-3">
            <p dir="auto" className="min-w-0 flex-1 text-start break-words select-text">
              {line}
            </p>
            {number && (
              <button
                type="button"
                className={textButton}
                aria-label={`نسخ الرقم ${number}`}
                onClick={() => copy(index, number)}
              >
                {copied === index ? (
                  <Check aria-hidden className="size-4" strokeWidth={1.75} />
                ) : (
                  <Copy aria-hidden className="size-4" strokeWidth={1.75} />
                )}
                نسخ
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
