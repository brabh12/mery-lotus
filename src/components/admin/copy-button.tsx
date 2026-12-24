"use client"

import { Copy } from "lucide-react"
import { useSyncExternalStore } from "react"
import { toast } from "sonner"

import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const noSubscription = () => () => {}

// The site's address, known only in the browser ("" on the server).
export function useOrigin(): string {
  return useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => ""
  )
}

export function CopyButton({
  text,
  label,
  success,
  className,
}: {
  text: string
  label: string
  success: string
  className?: string
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(success)
    } catch {
      toast.error("تعذّر النسخ. اضغطي مطوّلاً على النص لنسخه.")
    }
  }
  return (
    <Button type="button" variant="outline" className={cn(outlineButton, "gap-2", className)} onClick={copy}>
      <Copy aria-hidden className="size-5" strokeWidth={1.75} />
      {label}
    </Button>
  )
}
