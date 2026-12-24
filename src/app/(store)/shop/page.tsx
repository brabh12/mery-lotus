import type { Metadata } from "next"

import { CatalogHidden, CatalogUnavailable, StoreNotice } from "@/components/store/notice"
import { ShopPage } from "@/components/store/shop-page"
import { container } from "@/components/store/ui"
import { getCachedCatalog } from "@/lib/catalog"
import { whatsappUrl } from "@/lib/whatsapp"

export const ensureStatic = "navigation"

export const metadata: Metadata = {
  title: "كل المنتجات · Mery's LotuS",
  description: "شموع وعطور وديكور وباقات هدايا مصنوعة يدوياً: ابحثي، صفّي حسب السعر والتوفّر، واطلبي مباشرة.",
  alternates: { canonical: "/shop" }, // one page for search engines, whatever the filters
}

export default async function Shop() {
  const catalog = await getCachedCatalog()
  if (!catalog?.settings) return <CatalogUnavailable path="/shop" />

  const { settings } = catalog
  const contactUrl = whatsappUrl(settings.whatsapp_number)
  if (!settings.catalog_visible) {
    return <CatalogHidden photoRequests={settings.photo_requests_enabled} contactUrl={contactUrl} />
  }
  if (!catalog.products.length) {
    return (
      <StoreNotice
        title="لا توجد منتجات متاحة حالياً"
        message="يسعدنا عودتكِ لاحقاً."
        photoRequests={settings.photo_requests_enabled}
        contactUrl={contactUrl}
      />
    )
  }
  return (
    <div className={`${container} pt-6`}>
      <h1 className="mb-4 text-2xl font-semibold">كل المنتجات</h1>
      <ShopPage catalog={catalog} />
    </div>
  )
}
