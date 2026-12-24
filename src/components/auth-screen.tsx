import Link from "next/link"
import type { ReactNode } from "react"

import { Backdrop, CornerSprays } from "@/components/backdrop"
import { LotusMark } from "@/components/lotus-mark"

// Shared frame of /login and /access-denied: the lotus, a heading, the task, a way to the shop.
export function AuthScreen({
  title,
  description,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <Backdrop />
      <CornerSprays className="lg:hidden" />
      <header className="mb-8 flex flex-col items-center text-center">
        <LotusMark className="mb-2 size-32" />
        <h1 className="text-3xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-pretty text-muted-foreground">{description}</p> : null}
      </header>
      {children}
      <Link
        href="/order"
        className="mt-6 inline-flex min-h-11 items-center self-center rounded-lg px-3 text-sm text-muted-foreground underline transition-colors hover:text-primary"
      >
        الانتقال إلى صفحة الطلب
      </Link>
    </main>
  )
}
