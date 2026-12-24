import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CartSkeleton } from "@/components/order/cart-skeleton"
import { OrderWizard } from "@/components/order/order-wizard"
import { ShopNotice } from "@/components/order/shop-notice"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getCachedCatalog, type CachedCatalog } from "@/lib/catalog"
import { clientText } from "@/lib/client-text"
import { whatsappUrl } from "@/lib/whatsapp"

export const metadata: Metadata = {
  title: "سلتكِ · Mery's LotuS",
  robots: { index: false }, // the store pages are the ones to find
}

export default function OrderPage() {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <Order />
    </Suspense>
  )
}

// The catalog comes from the cache, so the page is prerendered and served
// from the CDN without a database round trip (BRIEF §6: LCP). See getCachedCatalog().
async function Order() {
  return <OrderView catalog={await getCachedCatalog()} />
}

function OrderView({ catalog }: { catalog: CachedCatalog | null }) {
  const settings = catalog?.settings

  if (!catalog || !settings) {
    return (
      <ShopNotice
        shopName="Mery's LotuS"
        title="تعذّر تحميل المنتجات"
        message="نعتذر منكِ، أعيدي المحاولة بعد قليل."
      >
        <Button asChild variant="outline" className={`${outlineButton} mt-3 w-full`}>
          {/* A full reload on purpose: the point is to ask the server again. */}
          <a href="/order">إعادة المحاولة</a>
        </Button>
      </ShopNotice>
    )
  }

  const contactUrl = whatsappUrl(settings.whatsapp_number)

  if (!settings.orders_open) {
    return (
      <ShopNotice
        shopName={settings.shop_name}
        title="استقبال الطلبيات متوقف"
        message={
          clientText(settings.closed_message) ?? "نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً."
        }
        contactUrl={contactUrl}
      >
        <Button asChild variant="outline" className={`${outlineButton} w-full`}>
          <Link href="/">العودة إلى المتجر</Link>
        </Button>
      </ShopNotice>
    )
  }

  const later = contactUrl ? "يسعدنا تواصلكِ معنا، أو عودتكِ لاحقاً." : "يسعدنا عودتكِ لاحقاً."

  // With photo requests on, an empty or hidden catalog still leaves a way to order.
  if (catalog.products.length === 0 && !settings.photo_requests_enabled) {
    return (
      <ShopNotice
        shopName={settings.shop_name}
        title="لا توجد منتجات متاحة حالياً"
        message={later}
        contactUrl={contactUrl}
      />
    )
  }

  // Step 2 lists only wilayas with a delivery offer: with none, no order can be finished.
  if (!catalog.wilayas.some((w) => w.home_fee !== null || w.office_fee !== null)) {
    return (
      <ShopNotice
        shopName={settings.shop_name}
        title="التوصيل غير متاح حالياً"
        message={later}
        contactUrl={contactUrl}
      />
    )
  }

  return <OrderWizard catalog={{ ...catalog, settings }} />
}

function OrderSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4 md:p-6" aria-busy>
      <p className="sr-only" role="status">
        جارٍ تحميل السلة…
      </p>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-10 w-full" />
      <CartSkeleton />
    </main>
  )
}
