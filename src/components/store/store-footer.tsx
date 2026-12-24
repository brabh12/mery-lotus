import Image from "next/image"
import Link from "next/link"

import { PondStrip } from "@/components/backdrop"
import { NavLink } from "@/components/store/store-header"
import { container } from "@/components/store/ui"
import type { StoreNav } from "@/lib/store/nav"

export function StoreFooter({ nav }: { nav: StoreNav }) {
  const columns = [
    { title: "المتجر", links: nav.main },
    { title: "الأقسام", links: nav.categories },
    { title: "للتواصل والطلب", links: nav.contact },
  ].filter((column) => column.links.length > 0)

  return (
    <footer className="mt-auto pt-12">
      <PondStrip className="lg:block" />
      <div className="border-t bg-card">
        {/* The product page keeps a bar at the bottom of phones. */}
        <div
          className={`${container} grid grid-cols-2 gap-x-4 gap-y-8 py-8 lg:grid-cols-4 [html:has([data-buy-bar])_&]:pb-32 lg:[html:has([data-buy-bar])_&]:pb-8`}
        >
          <Link href="/" className="col-span-2 justify-self-center rounded-lg lg:col-span-1 lg:justify-self-start">
            <Image
              src="/brand/logo.svg"
              alt={nav.shopName}
              width={1212}
              height={1036}
              unoptimized
              className="h-auto w-34"
            />
          </Link>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="font-semibold">{column.title}</h2>
              <ul className="mt-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <NavLink
                      link={link}
                      className="flex min-h-11 items-center rounded-lg text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  )
}
