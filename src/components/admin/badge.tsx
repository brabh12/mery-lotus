import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  accent: "bg-accent text-accent-foreground",
}

// A small state mark: always an icon and words, never color alone.
export function StateBadge({
  icon: Icon,
  tone = "neutral",
  children,
}: {
  icon: LucideIcon
  tone?: keyof typeof TONES
  children: ReactNode
}) {
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", TONES[tone])}>
      <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
      {children}
    </span>
  )
}
