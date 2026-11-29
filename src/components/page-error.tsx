"use client"

import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

// A public page that failed to render: say so and offer another try.
export function PageError({ note, retry }: { note?: string; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">تعذّر عرض الصفحة</h1>
      <p className="text-pretty text-muted-foreground">
        نعتذر منكِ، أعيدي المحاولة بعد قليل.{note ? ` ${note}` : ""}
      </p>
      <Button type="button" className={`${primaryButton} mt-3 w-full`} onClick={() => retry()}>
        إعادة المحاولة
      </Button>
    </main>
  )
}
