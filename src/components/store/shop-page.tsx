import { Suspense } from "react"

import { ClosedNote } from "@/components/store/closed-note"
import { InlineScript } from "@/components/store/inline-script"
import { ShopBrowser, ShopView } from "@/components/store/shop-browser"
import type { CachedCatalog } from "@/lib/catalog"
import { toCard } from "@/lib/store/cards"
import { filledCategories } from "@/lib/store/nav"

// All products, or those of one category. The page is prerendered without filters; the browser
// then applies the ones in the address.
export function ShopPage({ catalog, categoryCode }: { catalog: CachedCatalog; categoryCode?: number }) {
  const categories = filledCategories(catalog).map(({ id, code, name }) => ({ id, code, name }))
  const id = categories.find((category) => category.code === categoryCode)?.id
  const props = {
    cards: catalog.products
      .filter((product) => !categoryCode || product.category_id === id)
      .map((product) => toCard(product, catalog.read_at)),
    categories,
    current: categoryCode,
    photoRequests: catalog.settings?.photo_requests_enabled ?? false,
  }
  const { settings } = catalog
  return (
    <>
      {settings && !settings.orders_open && (
        <div className="mb-4">
          <ClosedNote message={settings.closed_message} />
        </div>
      )}
      <Suspense
        fallback={
          <div id="shop-static">
            <ShopView {...props} />
            {/* With filters in the address, the full list would flash before the filtered one. */}
            <InlineScript
              html={`if(/[?&](q|category|offers|ready|bundles|max|sort)=/.test(location.search))document.getElementById("shop-static").style.visibility="hidden"`}
            />
          </div>
        }
      >
        <ShopBrowser {...props} />
      </Suspense>
    </>
  )
}
