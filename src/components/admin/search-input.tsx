// The one search box: magnifier at the start, 48px. Server and client safe.
import { Search } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

import { control } from "@/components/order/ui"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function SearchInput({
  className,
  inputClassName,
  children,
  ...input
}: Omit<ComponentProps<typeof Input>, "type"> & {
  inputClassName?: string
  children?: ReactNode // a button laid over the end of the box
}) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3.5 top-3.5 size-5 text-muted-foreground"
        strokeWidth={1.75}
      />
      <Input type="search" enterKeyHint="search" {...input} className={cn(control, "ps-11", inputClassName)} />
      {children}
    </div>
  )
}
