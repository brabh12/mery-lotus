"use client"

import { Plus } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { AddSheet } from "@/components/admin/add-sheet"
import { isActiveNavItem, NAV_ITEMS } from "@/components/admin/nav-items"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function Sidebar() {
  return <SidebarView pathname={usePathname()} />
}

// Desktop (lg and up). First in the DOM, so it sits on the start (right) side.
export function SidebarView({ pathname }: { pathname: string | null }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 overflow-y-auto border-e border-sidebar-border bg-sidebar p-4 text-sidebar-foreground lg:flex">
      <Image
        src="/brand/logo.svg"
        alt="Mery's LotuS"
        width={1212}
        height={1036}
        unoptimized
        className="mx-auto h-auto w-36"
      />
      <AddSheet
        pathname={pathname}
        trigger={
          <Button className="h-12 w-full gap-2">
            <Plus className="size-5" strokeWidth={1.75} aria-hidden />
            إضافة
          </Button>
        }
      />
      <nav aria-label="التنقل الرئيسي">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActiveNavItem(href, pathname)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? (pathname === href ? "page" : "true") : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-lg px-3 transition-colors duration-(--duration-fast)",
                    active
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-card hover:text-foreground"
                  )}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
