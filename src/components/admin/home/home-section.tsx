import Link from "next/link"
import { useId, type ReactNode } from "react"

import { textButton } from "@/components/order/ui"

export function HomeSection({
  title,
  note,
  link,
  children,
}: {
  title: string
  note?: string
  link?: { href: string; label: string }
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        {link && (
          <Link href={link.href} className={textButton}>
            {link.label}
          </Link>
        )}
      </div>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function QuietNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border bg-card p-4 text-muted-foreground">{children}</p>
}
