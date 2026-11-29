"use client"

import { RotateCw, WifiOff } from "lucide-react"

import { Button } from "@/components/ui/button"

// "Say what happened and offer إعادة المحاولة" (docs/DESIGN.md). Without onRetry the page reloads.
export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <section
      role="alert"
      className="mx-auto flex w-full max-w-md flex-col items-center rounded-2xl border bg-card px-6 py-10 text-center"
    >
      <WifiOff className="mb-4 size-8 text-destructive" strokeWidth={1.75} aria-hidden />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-1 max-w-[36ch] text-pretty text-muted-foreground">{description}</p>
      <Button
        className="mt-6 h-12 gap-2 px-5"
        onClick={() => (onRetry ? onRetry() : window.location.reload())}
      >
        <RotateCw className="size-5" strokeWidth={1.75} aria-hidden />
        إعادة المحاولة
      </Button>
    </section>
  )
}
