import { CalendarDays, MapPin, Ticket, Users } from "lucide-react"
import type { Metadata } from "next"
import { Suspense, type ReactNode } from "react"

import { BookingFlow } from "@/components/atelier/booking-flow"
import { Money } from "@/components/money"
import { ShopNotice } from "@/components/order/shop-notice"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { WorkshopWhen } from "@/components/workshops/when"
import { getPublicCatalog } from "@/lib/catalog"
import { formatNumber } from "@/lib/format"
import type { PublicWorkshop } from "@/lib/rpc-types"
import { whatsappUrl } from "@/lib/whatsapp"
import { getPublicWorkshop } from "@/lib/workshops/public"

export const metadata: Metadata = {
  title: "حجز ورشة · Mery's LotuS",
  description: "ورشات صناعة الشموع في متجر مريم.",
}

export default function AtelierPage({ params }: PageProps<"/atelier/[id]">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <Atelier params={params} />
    </Suspense>
  )
}

async function Atelier({ params }: { params: PageProps<"/atelier/[id]">["params"] }) {
  const { id } = await params
  const workshop = await getPublicWorkshop(id)

  if (workshop === "error") {
    return (
      <ShopNotice
        shopName="Mery's LotuS"
        title="تعذّر تحميل الورشة"
        message="نعتذر منكِ، أعيدي المحاولة بعد قليل."
      >
        <Button asChild variant="outline" className={`${outlineButton} mt-3 w-full`}>
          {/* A full reload on purpose: the point is to ask the server again. */}
          <a href={`/atelier/${encodeURIComponent(id)}`}>إعادة المحاولة</a>
        </Button>
      </ShopNotice>
    )
  }

  if (workshop === "missing") {
    const settings = (await getPublicCatalog())?.settings
    return (
      <ShopNotice
        shopName={settings?.shop_name ?? "Mery's LotuS"}
        title="هذه الورشة غير متاحة"
        message="ربما أُغلق الحجز فيها، أو أن الرابط غير صحيح."
        contactUrl={whatsappUrl(settings?.whatsapp_number)}
      />
    )
  }

  return (
    <BookingFlow key={workshop.id} workshop={workshop}>
      <Details workshop={workshop} />
    </BookingFlow>
  )
}

function Details({ workshop }: { workshop: PublicWorkshop }) {
  return (
    <>
      <dl className="flex flex-col divide-y rounded-xl border bg-card px-4">
        <Detail icon={<CalendarDays aria-hidden />} label="الموعد">
          <WorkshopWhen startsAt={workshop.starts_at} endsAt={workshop.ends_at} />
        </Detail>
        {workshop.place ? (
          <Detail icon={<MapPin aria-hidden />} label="المكان">
            <bdi className="min-w-0 wrap-anywhere">{workshop.place}</bdi>
          </Detail>
        ) : null}
        <Detail icon={<Ticket aria-hidden />} label="سعر المقعد">
          {workshop.price_per_seat === 0 ? "مجاناً" : <Money amount={workshop.price_per_seat} />}
        </Detail>
        {workshop.has_started ? null : (
          <Detail icon={<Users aria-hidden />} label="المقاعد المتبقية">
            {workshop.remaining_seats === 0 ? (
              "اكتملت المقاعد"
            ) : (
              <bdi dir="ltr" className="tabular-nums">
                {formatNumber(workshop.remaining_seats)}
              </bdi>
            )}
          </Detail>
        )}
      </dl>
      {workshop.notes ? (
        <p className="whitespace-pre-line wrap-anywhere [unicode-bidi:plaintext]">{workshop.notes}</p>
      ) : null}
    </>
  )
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    // One wrapper per pair; the icon sits in the term, beside both lines.
    <div className="relative py-3 ps-8 [&_svg]:absolute [&_svg]:start-0 [&_svg]:top-4 [&_svg]:size-5 [&_svg]:text-muted-foreground">
      <dt className="text-sm text-muted-foreground">
        {icon}
        {label}
      </dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  )
}

function BookingSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4 md:p-6" aria-busy>
      <p className="sr-only" role="status">
        جارٍ تحميل الورشة…
      </p>
      <div className="flex items-center justify-center gap-3">
        <Skeleton className="size-12" />
        <div className="flex flex-col gap-1">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-5 w-44" />
        </div>
      </div>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-52 w-full rounded-xl" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </main>
  )
}
