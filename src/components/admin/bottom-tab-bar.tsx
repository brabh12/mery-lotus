"use client"

import { Plus } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { AddSheet } from "@/components/admin/add-sheet"
import { isActiveNavItem, NAV_ITEMS, type NavItem } from "@/components/admin/nav-items"
import { cn } from "@/lib/utils"

export function BottomTabBar() {
  return <BottomTabBarView pathname={usePathname()} />
}

// Also the Suspense fallback, with no active tab.
export function BottomTabBarView({ pathname }: { pathname: string | null }) {
  const [home, orders, finance, more] = NAV_ITEMS

  return (
    <nav
      aria-label="التنقل الرئيسي"
      data-slot="admin-tabbar"
      className="fixed inset-x-0 bottom-0 z-30 bg-card pb-[env(safe-area-inset-bottom)] shadow-bar lg:hidden"
    >
      <ul className="mx-auto grid h-(--tabbar-height) max-w-lg grid-cols-5 px-1">
        <Tab item={home} pathname={pathname} />
        <Tab item={orders} pathname={pathname} />
        <li className="flex items-center justify-center">
          <AddSheet
            pathname={pathname}
            trigger={
              <button
                type="button"
                aria-label="إضافة"
                className="flex size-14 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised transition-[background-color,transform] duration-(--duration-fast) hover:bg-primary-hover active:scale-95 active:bg-primary-active"
              >
                <Plus className="size-6" strokeWidth={1.75} aria-hidden />
              </button>
            }
          />
        </li>
        <Tab item={finance} pathname={pathname} />
        <Tab item={more} pathname={pathname} />
      </ul>
    </nav>
  )
}

function Tab({ item, pathname }: { item: NavItem; pathname: string | null }) {
  const { href, label, icon: Icon } = item
  const active = isActiveNavItem(href, pathname)

  return (
    <li className="flex">
      <Link
        href={href}
        aria-current={active ? (pathname === href ? "page" : "true") : undefined}
        className="group flex flex-1 items-center justify-center rounded-xl focus-visible:-outline-offset-2"
      >
        <span
          className={cn(
            "flex min-w-16 flex-col items-center rounded-2xl px-1.5 py-1 text-xs transition-colors duration-(--duration-fast)",
            active
              ? "bg-accent font-medium text-accent-foreground"
              : "text-muted-foreground group-hover:text-foreground group-active:bg-muted"
          )}
        >
          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
          {label}
        </span>
      </Link>
    </li>
  )
}
