import type { MetadataRoute } from "next"

import { getCachedCatalog } from "@/lib/catalog"
import { productImageUrl } from "@/lib/product-image"
import { filledCategories } from "@/lib/store/nav"
import { absoluteUrl } from "@/lib/store/site"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getCachedCatalog()
  return [
    { url: absoluteUrl("/") },
    ...(catalog?.products.length ? [{ url: absoluteUrl("/shop") }] : []),
    ...filledCategories(catalog).map((category) => ({ url: absoluteUrl(`/category/${category.code}`) })),
    ...(catalog?.products ?? []).map((product) => ({
      url: absoluteUrl(`/product/${product.code}`),
      images: product.images.map((image) => productImageUrl(image.path)),
    })),
  ]
}
