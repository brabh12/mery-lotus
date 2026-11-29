// Status is always icon + Arabic label + color; flags follow the same rule (docs/DESIGN.md).
import {
  AlarmClock,
  Ban,
  CalendarClock,
  Gem,
  MessageSquareQuote,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"

import { ORDER_STATUS } from "@/lib/orders/status"
import type { OrderStatus } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

const chip =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap"

export function StatusChip({ status, className }: { status: OrderStatus; className?: string }) {
  const { label, icon: Icon, mirror, className: colors } = ORDER_STATUS[status]
  return (
    <span className={cn(chip, colors, className)}>
      <Icon className={cn("size-3.5", mirror && "rtl:-scale-x-100")} strokeWidth={1.75} aria-hidden />
      {label}
    </span>
  )
}

const FLAGS = {
  wedding: { label: "توزيعات العروس", icon: Gem, className: "border-primary bg-card text-primary" },
  overdue: {
    label: "متأخرة",
    icon: AlarmClock,
    className: "border-destructive bg-destructive text-destructive-foreground",
  },
  soon: {
    label: "موعدها قريب",
    icon: CalendarClock,
    className: "border-transparent bg-warning-soft text-warning-soft-foreground",
  },
  quote: {
    label: "طلب تسعيرة",
    icon: MessageSquareQuote,
    className: "border-transparent bg-info-soft text-info-soft-foreground",
  },
  overpaid: {
    label: "دفع زائد",
    icon: TriangleAlert,
    className: "border-transparent bg-warning-soft text-warning-soft-foreground",
  },
  blacklisted: {
    label: "محظورة",
    icon: Ban,
    className: "border-transparent bg-destructive-soft text-destructive-soft-foreground",
  },
} satisfies Record<string, { label: string; icon: LucideIcon; className: string }>

export type Flag = keyof typeof FLAGS

export function FlagBadges({
  flags,
  className,
}: {
  flags: Partial<Record<Flag, boolean>>
  className?: string
}) {
  const active = (Object.keys(FLAGS) as Flag[]).filter((flag) => flags[flag])
  if (active.length === 0) return null
  return (
    <span className={cn("flex flex-wrap gap-2", className)}>
      {active.map((flag) => {
        const { label, icon: Icon, className: colors } = FLAGS[flag]
        return (
          <span key={flag} className={cn(chip, colors)}>
            <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
            {label}
          </span>
        )
      })}
    </span>
  )
}
