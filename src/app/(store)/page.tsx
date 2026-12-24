import { MessageCircle } from "lucide-react"
import type { Metadata } from "next"
import { cacheLife } from "next/cache"
import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

import { CornerSprays } from "@/components/backdrop"
import { Money } from "@/components/money"
import { outlineButton, primaryButton, secondaryButton } from "@/components/order/ui"
import { ClosedNote } from "@/components/store/closed-note"
import { CategoryStem } from "@/components/store/category-stem"
import { JsonLd } from "@/components/store/json-ld"
import { CatalogUnavailable } from "@/components/store/notice"
import { Photo } from "@/components/store/photo"
import { ProductCard, ProductGrid } from "@/components/store/product-card"
import { SectionHeading } from "@/components/store/section-heading"
import { Stars } from "@/components/store/stars"
import { container } from "@/components/store/ui"
import { Button } from "@/components/ui/button"
import { WorkshopWhen } from "@/components/workshops/when"
import { getCachedCatalog } from "@/lib/catalog"
import { countDays } from "@/lib/order/text"
import type { PublicCatalog } from "@/lib/rpc-types"
import { arrange, toCard } from "@/lib/store/cards"
import { getProductReviews, getPublicWorkshops } from "@/lib/store/data"
import { filledCategories } from "@/lib/store/nav"
import { absoluteUrl } from "@/lib/store/site"
import { countReviews, countWilayas, endDay } from "@/lib/store/text"
import { whatsappUrl } from "@/lib/whatsapp"

// Served from the CDN. When the catalog cannot be read, the last good page stays.
export const ensureStatic = "navigation"

export const metadata: Metadata = {
  title: "متجر مريم · شموع وهدايا يدوية · Mery's LotuS",
  description: "شموع وعطور وديكور وباقات هدايا وتوزيعات عرائس تُصنع يدوياً، مع التوصيل إلى الولايات.",
  alternates: { canonical: "/" },
}

const REVIEWS_FROM = 3
const AVERAGE_FROM = 5

export default async function HomePage() {
  const catalog = await getCachedCatalog()
  if (!catalog?.settings) return <CatalogUnavailable path="/" />

  const { settings, products, read_at: now } = catalog
  const [reviews, workshops] = await Promise.all([homeReviews(catalog), getPublicWorkshops()])
  const categories = filledCategories(catalog)
  const cards = products.map((product) => toCard(product, now))
  const open = cards.filter((card) => card.stock !== "sold_out")

  const offers = arrange(open.filter((card) => card.offer), 8)
  // One date for the section only when every offer ends together.
  const ends = new Set(offers.map((card) => card.offer!.ends))
  const [sameEnd] = ends.size === 1 ? ends : [null]
  const names = new Set(products.flatMap((p) => (p.promotion ? [p.promotion.name] : [])))
  const [offerName] = names.size === 1 ? names : ["عروض المتجر"]

  const ready = arrange(open.filter((card) => card.stock === "ready"), 8)
  const seen = new Set([...offers, ...ready].map((card) => card.code))
  const others = open
    .filter((card) => !seen.has(card.code) && !card.isBundle)
    .sort((a, b) => Number(b.isNew) - Number(a.isNew) || (a.isNew ? b.createdAt - a.createdAt : 0))
  // One or two new pieces do not fill a section: they lead the rest of the catalog instead.
  const fresh = arrange(others.filter((card) => card.isNew), 8)
  const allNew = fresh.length >= 4
  const latest = allNew ? fresh : arrange(others, 8)
  const bundles = arrange(open.filter((card) => card.isBundle), 4)
  const wedding = products.filter((product) => product.is_wedding)
  const weddingCategory = categories.find((c) => c.id === wedding[0]?.category_id)
  const heroPhoto = open.find((card) => card.image)
  const whatsapp = whatsappUrl(settings.whatsapp_number)

  return (
    <>
      <JsonLd
        data={{
          "@type": "Organization",
          name: settings.shop_name,
          url: absoluteUrl("/"),
          logo: absoluteUrl("/icons/icon-512.png"),
        }}
      />
      <Hero shopName={settings.shop_name} photo={heroPhoto?.image ?? null} photoAlt={heroPhoto?.name ?? ""} browse={products.length > 0} />

      {!settings.orders_open && (
        <div className={`${container} pt-6`}>
          <ClosedNote message={settings.closed_message} />
        </div>
      )}

      {categories.length > 0 && (
        <Section>
          <SectionHeading>الأقسام</SectionHeading>
          <CategoryStem categories={categories} />
        </Section>
      )}

      {offers.length > 0 && (
        <Section>
          <SectionHeading href="/shop?offers=1" note={sameEnd ? `حتى ${endDay(sameEnd)}` : null}>
            {offerName}
          </SectionHeading>
          <ProductGrid cards={offers} />
        </Section>
      )}

      {ready.length > 1 && (
        <Section>
          <SectionHeading href="/shop?ready=1" note="تُرسل بعد تأكيد الطلبية">
            جاهزة للإرسال
          </SectionHeading>
          {/* The pieces stand on one gold shelf. */}
          <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain border-b-2 border-ribbon-thread px-4 pt-1 [scrollbar-width:none] md:mx-0 md:gap-4 md:px-1">
            {ready.map((card) => (
              <li key={card.code} className="w-[44vw] max-w-66 shrink-0 snap-start *:rounded-b-none *:border-b-0">
                <ProductCard card={card} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {latest.length > 0 && (
        <Section>
          <SectionHeading href={allNew ? "/shop?sort=new" : "/shop"}>
            {allNew ? "وصل حديثاً" : "من منتجاتنا"}
          </SectionHeading>
          <ProductGrid cards={latest} />
        </Section>
      )}

      {bundles.length > 0 && (
        <Section>
          <SectionHeading href="/shop?bundles=1">علب مجمّعة</SectionHeading>
          <ProductGrid cards={bundles} />
        </Section>
      )}

      {wedding.length > 0 && (
        <section aria-labelledby="wedding" className="mt-12 border-y bg-muted lg:mt-16">
          <div className={`${container} flex items-end gap-4 lg:justify-center lg:gap-16`}>
            <div className="flex-1 self-center py-8 lg:max-w-md lg:flex-none lg:py-12">
              <h2 id="wedding" className="text-xl font-semibold lg:text-2xl">
                توزيعات العروس
              </h2>
              <p className="mt-2 text-pretty text-muted-foreground">
                نحضّرها حسب موعد مناسبتكِ وعدد المدعوين والألوان التي تختارينها.
              </p>
              <Button asChild variant="outline" className={`${outlineButton} mt-4`}>
                <Link
                  href={
                    wedding.length === 1 || !weddingCategory
                      ? `/product/${wedding[0].code}`
                      : `/category/${weddingCategory.code}`
                  }
                >
                  اختيار التوزيعات
                </Link>
              </Button>
            </div>
            <div
              aria-hidden
              className="h-56 w-32 shrink-0 bg-[url(/brand/scene-gifts.svg)] bg-size-[12rem] bg-bottom bg-no-repeat sm:w-48 lg:h-80 lg:w-72 lg:bg-size-[18rem]"
            />
          </div>
        </section>
      )}

      <HowItWorks settings={settings} wilayas={catalog.wilayas} hasReady={ready.length > 0} />

      {reviews && (
        <Section>
          <SectionHeading note={reviews.average ? `${reviews.average} من 5، حسب ${countReviews(reviews.count)}` : null}>
            آراء الزبونات
          </SectionHeading>
          <ul className="grid divide-y lg:grid-cols-3 lg:gap-8 lg:divide-y-0">
            {reviews.quotes.map((review) => (
              <li key={review.id} className="flex flex-col gap-2 py-5 first:pt-0 lg:py-0">
                <Stars rating={review.rating} />
                <blockquote className="line-clamp-5 text-pretty wrap-anywhere">{review.body}</blockquote>
                <p className="text-sm text-muted-foreground">
                  <bdi>{review.display_name}</bdi>، عن{" "}
                  <Link href={`/product/${review.product.code}`} className="-my-2.5 inline-block py-2.5 text-primary underline">
                    {review.product.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {workshops.length > 0 && (
        <Section id="workshops">
          <SectionHeading>ورشات الشموع</SectionHeading>
          <ul className="divide-y border-y">
            {workshops.map((workshop) => (
              <li key={workshop.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                <div className="min-w-56 flex-1">
                  <h3 className="text-lg font-semibold wrap-anywhere">{workshop.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    <When startsAt={workshop.starts_at} endsAt={workshop.ends_at} />
                    {workshop.place && (
                      <>
                        ، <bdi>{workshop.place}</bdi>
                      </>
                    )}
                  </p>
                </div>
                <span className="font-semibold">
                  {workshop.price_per_seat === 0 ? "مجاناً" : <Money amount={workshop.price_per_seat} />}
                </span>
                {workshop.remaining_seats > 0 ? (
                  <Button asChild variant="outline" className={outlineButton}>
                    <Link href={`/atelier/${workshop.id}`} aria-label={`حجز مقعد في ${workshop.title}`}>
                      حجز مقعد
                    </Link>
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">اكتملت المقاعد</span>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(settings.photo_requests_enabled || whatsapp) && (
        <Section>
          <SectionHeading>لم تجدي ما تبحثين عنه؟</SectionHeading>
          <p className="max-w-prose text-pretty">
            {settings.photo_requests_enabled
              ? "أرسلي لنا صورة لما يعجبكِ مع وصف قصير، ونرسل لكِ عرض السعر."
              : "راسلينا، ونساعدكِ على اختيار ما يناسبكِ."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {settings.photo_requests_enabled && (
              <Button asChild variant="outline" className={outlineButton}>
                <Link href="/order?photo=1">الطلب من صورة</Link>
              </Button>
            )}
            {whatsapp && (
              <Button asChild variant="secondary" className={secondaryButton}>
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden />
                  مراسلتنا على واتساب
                </a>
              </Button>
            )}
          </div>
        </Section>
      )}
    </>
  )
}

// Cached because date-fns reads the clock while formatting, which a prerender does not allow.
async function When(props: { startsAt: string; endsAt: string | null }) {
  "use cache"
  cacheLife("days")
  return <WorkshopWhen {...props} />
}

function Section({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section id={id} className={`${container} scroll-mt-20 pt-12 lg:pt-16`}>
      {children}
    </section>
  )
}

function Hero({
  shopName,
  photo,
  photoAlt,
  browse,
}: {
  shopName: string
  photo: string | null
  photoAlt: string
  browse: boolean
}) {
  return (
    <section className="relative isolate overflow-hidden border-b">
      <CornerSprays className="lg:hidden" />
      <div
        className={`${container} flex flex-col items-center gap-3 pt-5 pb-14 text-center lg:pt-10 lg:pb-32 ${
          photo ? "lg:grid lg:grid-cols-[1fr_auto] lg:gap-x-16 lg:gap-y-5 lg:text-start" : ""
        }`}
      >
        <div className="flex items-center gap-5 lg:contents">
          <Image
            src="/brand/logo.svg"
            alt={shopName}
            width={1212}
            height={1036}
            unoptimized
            loading="eager"
            className="h-auto w-34 lg:w-44 lg:self-end"
          />
          {photo && (
            <Photo
              path={photo}
              alt={photoAlt}
              sizes="(min-width: 1024px) 320px, 112px"
              eager
              className="aspect-[4/5] w-28 rounded-xl lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:w-80"
            />
          )}
        </div>
        <h1 className="max-w-xl text-2xl font-semibold lg:text-4xl">
          شموع وعطور وديكور وهدايا تُصنع يدوياً في متجر مريم
        </h1>
        <Button asChild className={`${primaryButton} min-w-48 lg:self-start lg:justify-self-start`}>
          <Link href={browse ? "/shop" : "/order?photo=1"}>{browse ? "تصفّح المنتجات" : "الطلب من صورة"}</Link>
        </Button>
      </div>
      {/* The pond is the ground the opening stands on. The widest screens have the side ponds instead. */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-20 bg-[url(/brand/pond.svg),url(/brand/pond.svg)] bg-size-[16rem] bg-position-[right_-10.5rem_bottom,left_-10.5rem_bottom] bg-no-repeat lg:h-32 lg:bg-size-[20rem] lg:bg-position-[right_-3rem_bottom,left_-3rem_bottom] min-[1700px]:hidden"
      />
    </section>
  )
}

function HowItWorks({
  settings,
  wilayas,
  hasReady,
}: {
  settings: NonNullable<PublicCatalog["settings"]>
  wilayas: PublicCatalog["wilayas"]
  hasReady: boolean
}) {
  const served = wilayas.filter((w) => w.home_fee !== null || w.office_fee !== null).length
  const steps = [
    {
      title: "تختارين",
      text: settings.photo_requests_enabled
        ? "أضيفي القطع إلى السلة، أو أرسلي لنا صورة لما يعجبكِ."
        : "أضيفي القطع إلى السلة، ثم اكتبي عنوان التوصيل.",
    },
    {
      title: "نؤكّد معكِ",
      text:
        settings.deposit_percent > 0 ? (
          <>
            نتواصل معكِ لتأكيد الطلبية. نطلب عربوناً قدره {settings.deposit_percent}%
            {settings.deposit_min_subtotal > 0 && (
              <>
                {" "}
                للطلبيات ابتداءً من <Money amount={settings.deposit_min_subtotal} />
              </>
            )}
            .
          </>
        ) : (
          "نتواصل معكِ لتأكيد الطلبية قبل تحضيرها."
        ),
    },
    {
      title: "نحضّر ونرسل",
      text: `${hasReady ? "القطع الجاهزة تُرسل بعد التأكيد، والباقي يُحضَّر" : "تُحضَّر طلبيتكِ"} خصيصاً لكِ خلال ${countDays(settings.default_prep_days)} تقريباً.${
        served ? ` نوصل إلى ${countWilayas(served)}.` : ""
      }`,
    },
  ]
  return (
    <Section id="how">
      <SectionHeading>كيف تطلبين</SectionHeading>
      <ol className="divide-y border-y">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-4 py-4">
            <bdi dir="ltr" aria-hidden className="w-6 shrink-0 text-2xl font-semibold text-primary tabular-nums">
              {index + 1}
            </bdi>
            <div className="lg:flex lg:flex-1 lg:items-baseline lg:gap-8">
              <h3 className="text-lg font-semibold lg:w-40 lg:shrink-0">{step.title}</h3>
              <p className="text-pretty text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}

// The newest written reviews, from the third published one on. The average waits for five.
async function homeReviews(catalog: PublicCatalog) {
  const rated = catalog.products.filter((product) => product.rating)
  const count = rated.reduce((sum, product) => sum + product.rating!.count, 0)
  if (count < REVIEWS_FROM) return null

  const most = rated.toSorted((a, b) => b.rating!.count - a.rating!.count).slice(0, 6)
  const lists = await Promise.all(
    most.map(async (product) =>
      (await getProductReviews(product.code)).map((review) => ({ ...review, product }))
    )
  )
  const quotes = lists
    .flat()
    .filter((review) => review.body)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 3)
  if (!quotes.length) return null
  const total = rated.reduce((sum, product) => sum + product.rating!.average * product.rating!.count, 0)
  return { quotes, count, average: count >= AVERAGE_FROM ? Math.round((total / count) * 10) / 10 : null }
}
