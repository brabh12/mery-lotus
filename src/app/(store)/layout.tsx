import { Backdrop } from "@/components/backdrop"
import { StoreAnnouncement } from "@/components/store/store-announcement"
import { StoreFooter } from "@/components/store/store-footer"
import { StoreHeader } from "@/components/store/store-header"
import { getCachedCatalog } from "@/lib/catalog"
import { getPublicWorkshops } from "@/lib/store/data"
import { storeNav } from "@/lib/store/nav"

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [catalog, workshops] = await Promise.all([getCachedCatalog(), getPublicWorkshops()])
  const nav = storeNav(catalog, workshops)

  return (
    <>
      <Backdrop store />
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-card px-4 py-3 focus:not-sr-only focus:absolute focus:top-2 focus:start-2"
      >
        الانتقال إلى المحتوى
      </a>
      <StoreAnnouncement />
      <StoreHeader nav={nav} />
      <main id="content" className="flex flex-1 flex-col">
        {children}
      </main>
      <StoreFooter nav={nav} />
    </>
  )
}
