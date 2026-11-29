import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

type BackLink = { href: string; label: string }

export function PageHeader({
  title,
  description,
  back,
}: {
  title: string
  description?: ReactNode
  back?: BackLink
}) {
  return (
    <header className="mb-6">
      {back ? (
        <Link
          href={back.href}
          className="-ms-2 mb-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {/* Mirrored: "back" points to the right in Arabic. */}
          <ArrowLeft className="size-5 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
          {back.label}
        </Link>
      ) : null}
      <h1 className="text-2xl font-semibold">{title}</h1>
      {description ? <p className="text-muted-foreground">{description}</p> : null}
    </header>
  )
}
