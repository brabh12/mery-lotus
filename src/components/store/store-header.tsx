import Link from "next/link"

import { LotusMark } from "@/components/lotus-mark"
import { CartLink } from "@/components/store/cart-link"
import { DesktopSearch, PhoneSearch } from "@/components/store/header-search"
import { StoreMenu } from "@/components/store/store-menu"
import { container, rowLink } from "@/components/store/ui"
import type { StoreNav } from "@/lib/store/nav"

export function StoreHeader({ nav }: { nav: StoreNav }) {
  return (
    <header data-store-header className="sticky top-0 z-30 border-b bg-card">
      <div className={`${container} flex h-14 items-center gap-1 pe-1 md:pe-4 lg:h-18 lg:gap-6 lg:pe-6`}>
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg me-auto lg:me-0">
          <LotusMark className="size-8" />
          <span className="truncate font-semibold">
            <bdi>{nav.shopName}</bdi>
          </span>
        </Link>
        <nav aria-label="الرئيسية" className="hidden me-auto lg:block">
          <ul className="flex items-center gap-1">
            {nav.main.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={`${rowLink} px-3`}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <DesktopSearch />
        <PhoneSearch />
        <CartLink />
        <StoreMenu>
          <nav aria-label="القائمة">
            <MenuList links={nav.main} />
            {nav.categories.length > 0 && (
              <>
                <h3 className="mt-6 mb-1 px-2 text-sm font-semibold text-muted-foreground">الأقسام</h3>
                <MenuList links={nav.categories} />
              </>
            )}
            <h3 className="mt-6 mb-1 px-2 text-sm font-semibold text-muted-foreground">للتواصل والطلب</h3>
            <MenuList links={nav.contact} />
          </nav>
        </StoreMenu>
      </div>
    </header>
  )
}

function MenuList({ links }: { links: StoreNav["main"] }) {
  return (
    <ul>
      {links.map((link) => (
        <li key={link.href}>
          <NavLink link={link} className={rowLink} />
        </li>
      ))}
    </ul>
  )
}

export function NavLink({ link, className }: { link: StoreNav["main"][number]; className: string }) {
  return link.href.startsWith("https:") ? (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
      {link.label}
    </a>
  ) : (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  )
}
