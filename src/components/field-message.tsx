import { CircleAlert } from "lucide-react"
import type { ReactNode } from "react"

// The error under a field: brick, an icon and words. Renders nothing without a message.
export function FieldMessage({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
      <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  )
}
