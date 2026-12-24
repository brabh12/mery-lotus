import type { Metadata } from "next"
import Link from "next/link"

import { Backdrop, CornerSprays } from "@/components/backdrop"
import { LotusMark } from "@/components/lotus-mark"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "الصفحة غير موجودة · Mery's LotuS" }

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <Backdrop />
      <CornerSprays className="lg:hidden" />
      <LotusMark className="size-24" />
      <h1 className="text-2xl font-semibold">هذه الصفحة غير موجودة</h1>
      <p className="text-pretty text-muted-foreground">ربما تغيّر الرابط، أو كُتب بشكل غير صحيح.</p>
      <Button asChild className={`${primaryButton} mt-2 w-full`}>
        <Link href="/">الانتقال إلى المتجر</Link>
      </Button>
    </main>
  )
}
