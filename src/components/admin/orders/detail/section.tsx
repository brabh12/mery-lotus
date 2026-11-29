import { Pencil, Plus } from "lucide-react"
import { useId, type ReactNode } from "react"

import { textButton } from "@/components/order/ui"
import { cn } from "@/lib/utils"

// One porcelain sheet with a title and, at most, one quiet action beside it.
export function Section({
  anchor,
  title,
  action,
  children,
}: {
  anchor?: string // lets a link on the page jump here
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <section id={anchor} aria-labelledby={id} className="scroll-mt-4 rounded-2xl border bg-card p-4">
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function SectionAction({
  onClick,
  label,
  kind = "edit",
  describe,
}: {
  onClick: () => void
  label: string
  kind?: "edit" | "add"
  describe?: string // completes the label for screen readers
}) {
  const Icon = kind === "edit" ? Pencil : Plus
  return (
    <button type="button" onClick={onClick} className={textButton}>
      <Icon aria-hidden className="size-4" strokeWidth={1.75} />
      {label}
      {describe && <span className="sr-only"> {describe}</span>}
    </button>
  )
}

// "label … value" rows.
export function Rows({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col gap-2">{children}</dl>
}

export function Row({
  label,
  children,
  strong = false,
  className,
}: {
  label: string
  children: ReactNode
  strong?: boolean
  className?: string
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", className)}>
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={
          strong ? "min-w-0 text-end text-xl font-semibold" : "min-w-0 text-end wrap-anywhere"
        }
      >
        {children}
      </dd>
    </div>
  )
}
