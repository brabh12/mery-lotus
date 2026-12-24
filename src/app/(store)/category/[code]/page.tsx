import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { Breadcrumbs } from "@/components/store/breadcrumbs"
import { CatalogHidden, CatalogUnavailable } from "@/components/store/notice"
import { ShopPage } from "@/components/store/shop-page"
import { container } from "@/components/store/ui"
import { getCachedCatalog } from "@/lib/catalog"
import { clientText } from "@/lib/client-text"
import { filledCategories } from "@/lib/store/nav"
import { orNone, parseCode } from "@/lib/store/params"
import { whatsappUrl } from "@/lib/whatsapp"

// The whole page is made before it is sent, so an unknown category is a real 404.
export const ensureStatic = "navigation"
// A placeholder would commit to a 200 first; links to this page prefetch all of it instead.
export const instant = false

export async function generateStaticParams() {
  return orNone(filledCategories(await getCachedCatalog()).map((category) => category.code))
}

async function find(params: PageProps<"/category/[code]">["params"]) {
  const code = parseCode((await params).code)
  if (code === null) notFound()
  const catalog = await getCachedCatalog()
  return { code, catalog, category: filledCategories(catalog).find((c) => c.code === code) }
}

export async function generateMetadata({ params }: PageProps<"/category/[code]">): Promise<Metadata> {
  const { code, category } = await find(params)
  if (!category) return { title: "الأقسام · Mery's LotuS", robots: { index: false } }
  return {
    title: `${category.name} · Mery's LotuS`,
    description:
      clientText(category.description) ?? `${category.name} من متجر مريم، مصنوعة يدوياً. اختاري ما يعجبكِ واطلبي مباشرة.`,
    alternates: { canonical: `/category/${code}` },
  }
}

export default async function CategoryPage({ params }: PageProps<"/category/[code]">) {
  const { code, catalog, category } = await find(params)
  if (!catalog?.settings) return <CatalogUnavailable path={`/category/${code}`} />

  const { settings } = catalog
  if (!settings.catalog_visible) {
    return (
      <CatalogHidden
        photoRequests={settings.photo_requests_enabled}
        contactUrl={whatsappUrl(settings.whatsapp_number)}
      />
    )
  }
  if (!category) notFound()

  const description = clientText(category.description)
  return (
    <div className={`${container} pt-2`}>
      <Breadcrumbs
        steps={[
          { name: "الرئيسية", path: "/" },
          { name: "المنتجات", path: "/shop" },
          { name: category.name, path: `/category/${code}` },
        ]}
      />
      <div className="mt-2 mb-4">
        <h1 className="text-2xl font-semibold">{category.name}</h1>
        {description && <p className="max-w-prose whitespace-pre-line text-muted-foreground">{description}</p>}
      </div>
      <ShopPage catalog={catalog} categoryCode={code} />
    </div>
  )
}
