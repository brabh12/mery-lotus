import { useId, type ReactNode } from "react"

import { cn } from "@/lib/utils"

// One chart with its written figures. An empty period gets a sentence and an action instead.
export function ChartCard({
  title,
  description,
  className,
  children,
}: {
  title: string
  description?: string
  className?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      <div className="mt-3 overflow-hidden rounded-2xl border bg-card">{children}</div>
    </section>
  )
}

export function ChartEmpty({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <p className="max-w-[36ch] text-pretty text-muted-foreground">{message}</p>
      {action}
    </div>
  )
}
