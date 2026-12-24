import { Suspense } from "react"

import { Backdrop } from "@/components/backdrop"
import { StoreAnnouncement } from "@/components/store/store-announcement"

export default function OrderLayout({ children }: LayoutProps<"/order">) {
  return (
    <>
      <Backdrop />
      {/* Prerendered with the page; the boundary only matters while the catalog cannot be read. */}
      <Suspense>
        <StoreAnnouncement links={false} />
      </Suspense>
      {children}
    </>
  )
}
