import type { PublicCatalog, PublicWorkshopCard } from "@/lib/rpc-types"
import { whatsappUrl } from "@/lib/whatsapp"

type NavLink = { href: string; label: string }

export type StoreNav = {
  shopName: string
  main: NavLink[]
  categories: NavLink[]
  contact: NavLink[]
}

// Only what exists: no link to an empty page.
export function storeNav(catalog: PublicCatalog | null, workshops: PublicWorkshopCard[]): StoreNav {
  const products = catalog?.products ?? []
  const settings = catalog?.settings
  const whatsapp = whatsappUrl(settings?.whatsapp_number)
  return {
    shopName: settings?.shop_name ?? "Mery's LotuS",
    main: [
      ...(products.length ? [{ href: "/shop", label: "كل المنتجات" }] : []),
      ...(products.some((p) => p.promotion) ? [{ href: "/shop?offers=1", label: "العروض" }] : []),
      ...(workshops.length ? [{ href: "/#workshops", label: "ورشات الشموع" }] : []),
      { href: "/#how", label: "كيف تطلبين" },
    ],
    categories: filledCategories(catalog).map((c) => ({ href: `/category/${c.code}`, label: c.name })),
    contact: [
      ...(settings?.photo_requests_enabled ? [{ href: "/order?photo=1", label: "الطلب من صورة" }] : []),
      ...(whatsapp ? [{ href: whatsapp, label: "مراسلتنا على واتساب" }] : []),
      { href: "/order", label: "السلة" },
    ],
  }
}

export function filledCategories(catalog: PublicCatalog | null) {
  return (catalog?.categories ?? [])
    .map((category) => ({
      ...category,
      count: catalog!.products.filter((p) => p.category_id === category.id).length,
    }))
    .filter((category) => category.count > 0)
}
