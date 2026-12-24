import Link from "next/link"
import type { ReactNode } from "react"

import { textButton } from "@/components/order/ui"

// Section title closed by a lotus sprig, with an optional way to see everything.
export function SectionHeading({
  id,
  children,
  note,
  href,
  hrefLabel = "عرض الكل",
}: {
  id?: string
  children: ReactNode
  note?: ReactNode
  href?: string
  hrefLabel?: string
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h2 id={id} className="text-xl font-semibold lg:text-2xl">
            {children}
          </h2>
          <span
            aria-hidden
            className="h-6 w-30 shrink-0 bg-[url(/brand/sprig.svg)] bg-contain bg-no-repeat max-[25rem]:w-16 max-[25rem]:bg-cover max-[25rem]:bg-right rtl:-scale-x-100"
          />
        </div>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {href && (
        <Link href={href} className={`${textButton} -me-2 shrink-0`}>
          {hrefLabel}
        </Link>
      )}
    </div>
  )
}
