import { Announcements } from "@/components/store/announcements"
import { getCachedCatalog } from "@/lib/catalog"

// The owner's announcement, above the page. Checkout passes `links={false}`: nothing there
// should lead away from the order.
export async function StoreAnnouncement({ links = true }: { links?: boolean }) {
  const catalog = await getCachedCatalog()
  if (!catalog?.announcements.length) return null
  const items = catalog.announcements
    .filter((a) => !a.ends_at || Date.parse(a.ends_at) > catalog.read_at)
    .toSorted((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
  const initial = items.find((a) => Date.parse(a.starts_at) <= catalog.read_at)?.id ?? null
  return items.length ? <Announcements items={items} initial={initial} links={links} /> : null
}
