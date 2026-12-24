"use client"

import { Menu } from "lucide-react"
import { useState, type ReactNode } from "react"

import { Drawer } from "@/components/store/drawer"
import { iconButton } from "@/components/store/ui"

// The links come from the server as children.
export function StoreMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="القائمة" aria-haspopup="dialog" className={iconButton} onClick={() => setOpen(true)}>
        <Menu aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="القائمة" side="start">
        {children}
      </Drawer>
    </div>
  )
}
