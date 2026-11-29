"use client"

import type { ReactNode } from "react"
import { Direction } from "radix-ui"

// Radix primitives (Select, Popover, Tabs…) read the direction from here.
// The app is RTL only.
export function Providers({ children }: { children: ReactNode }) {
  return <Direction.DirectionProvider dir="rtl">{children}</Direction.DirectionProvider>
}
