import type { ReactNode } from "react"

import { LotusMark } from "@/components/lotus-mark"

// Lotus line, one sentence about what belongs here, at most one action.
export function EmptyState({
  title,
  description,
  action,
  heading: Heading = "h2",
}: {
  title: string
  description: string
  action?: ReactNode
  heading?: "h1" | "h2" // "h1" when it is the whole screen
}) {
  return (
    <section className="flex flex-col items-center rounded-2xl border bg-card px-6 py-10 text-center">
      <LotusMark className="mb-4 size-16" />
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="mt-1 max-w-[36ch] text-pretty text-muted-foreground">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </section>
  )
}
