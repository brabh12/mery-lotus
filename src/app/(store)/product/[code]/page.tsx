import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { Breadcrumbs } from "@/components/store/breadcrumbs"
import { BuyBox } from "@/components/store/buy-box"
import { Gallery } from "@/components/store/gallery"
import { JsonLd } from "@/components/store/json-ld"
import { CatalogHidden, CatalogUnavailable } from "@/components/store/notice"
import { ProductGrid } from "@/components/store/product-card"
import { ProductTag } from "@/components/store/product-tag"
import { SectionHeading } from "@/components/store/section-heading"
import { Stars } from "@/components/store/stars"
import { container } from "@/components/store/ui"
import { getCachedCatalog } from "@/lib/catalog"
import { clientText } from "@/lib/client-text"
import { countPieces, ofPieces } from "@/lib/order/text"
import { productImageUrl } from "@/lib/product-image"
import type { CatalogProduct, PublicReview } from "@/lib/rpc-types"
import { toCard } from "@/lib/store/cards"
import { getProductReviews } from "@/lib/store/data"
import { orNone, parseCode } from "@/lib/store/params"
import { absoluteUrl } from "@/lib/store/site"
import { countReviews } from "@/lib/store/text"
import { whatsappUrl } from "@/lib/whatsapp"

// The whole page is made before it is sent, so an unknown product is a real 404.
export const ensureStatic = "navigation"
// A placeholder would commit to a 200 first; links to this page prefetch all of it instead.
export const instant = false

export async function generateStaticParams() {
  return orNone((await getCachedCatalog())?.products.map((product) => product.code) ?? [])
}

async function find(params: PageProps<"/product/[code]">["params"]) {
  const code = parseCode((await params).code)
  if (code === null) notFound()
  const catalog = await getCachedCatalog()
  return { code, catalog, product: catalog?.products.find((p) => p.code === code) }
}

const summary = (product: CatalogProduct) =>
  clientText(product.description)?.replace(/\s+/g, " ").slice(0, 160) ??
  `${product.name} من متجر مريم، مصنوعة يدوياً. اختاري ما يعجبكِ واطلبي مباشرة.`

export async function generateMetadata({ params }: PageProps<"/product/[code]">): Promise<Metadata> {
  const { code, product } = await find(params)
  if (!product) return { title: "المنتجات · Mery's LotuS", robots: { index: false } }
  const title = `${product.name} · Mery's LotuS`
  const description = summary(product)
  const photo = product.images[0]
  return {
    title,
    description,
    alternates: { canonical: `/product/${code}` },
    // Setting openGraph replaces the site's, image included: only with a photo of its own.
    ...(photo && {
      openGraph: {
        type: "website",
        siteName: "Mery's LotuS",
        locale: "ar_DZ",
        title,
        description,
        url: `/product/${code}`,
        images: [{ url: productImageUrl(photo.path), alt: photo.alt || product.name }],
      },
    }),
  }
}

export default async function ProductPage({ params }: PageProps<"/product/[code]">) {
  const { code, catalog, product } = await find(params)
  if (!catalog?.settings) return <CatalogUnavailable path={`/product/${code}`} />

  const { settings, read_at: now } = catalog
  const contactUrl = whatsappUrl(settings.whatsapp_number)
  if (!settings.catalog_visible) {
    return <CatalogHidden photoRequests={settings.photo_requests_enabled} contactUrl={contactUrl} />
  }
  if (!product) notFound()

  const reviews = product.rating ? await getProductReviews(code) : []
  const category = catalog.categories.find((c) => c.id === product.category_id)
  const card = toCard(product, now)
  const description = clientText(product.description)
  // Same category first, then the rest; nothing she cannot order.
  const related = catalog.products
    .filter((other) => other.id !== product.id)
    .map((other) => toCard(other, now))
    .filter((other) => other.stock !== "sold_out")
    .sort((a, b) => Number(b.category === card.category) - Number(a.category === card.category))
    .slice(0, 4)

  return (
    <div className={`${container} pt-2`}>
      <ProductJsonLd product={product} price={card.price} soldOut={card.stock === "sold_out"} />
      <Breadcrumbs
        steps={[
          { name: "الرئيسية", path: "/" },
          category
            ? { name: category.name, path: `/category/${category.code}` }
            : { name: "المنتجات", path: "/shop" },
          { name: product.name, path: `/product/${code}` },
        ]}
      />

      <div className="mt-2 grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-10">
        <div className="relative -mx-4 md:mx-0 lg:col-span-7">
          <Gallery name={product.name} images={product.images} />
          <ProductTag card={card} className="absolute top-3 start-4 md:start-3" />
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold wrap-anywhere lg:text-4xl">{product.name}</h1>
            {product.is_bundle && card.pieces > 0 && (
              <p className="text-muted-foreground">تضم {ofPieces(card.pieces)}</p>
            )}
            {product.rating && (
              <a href="#reviews" className="flex min-h-11 items-center gap-2 self-start text-sm text-muted-foreground">
                <Stars rating={product.rating.average} />
                <span className="underline">{countReviews(product.rating.count)}</span>
              </a>
            )}
          </div>

          <BuyBox
            product={product}
            settings={{
              orders_open: settings.orders_open,
              closed_message: clientText(settings.closed_message),
              deposit_percent: settings.deposit_percent,
              deposit_min_subtotal: settings.deposit_min_subtotal,
              deposit_always_wedding: settings.deposit_always_wedding,
            }}
            contactUrl={contactUrl}
          />

          {product.bundle_items.length > 0 && (
            <section aria-labelledby="contents">
              <h2 id="contents" className="text-lg font-semibold">
                محتوى العلبة
              </h2>
              <ul className="mt-2 divide-y border-y">
                {product.bundle_items.map((item) => (
                  <li key={item.product_id} className="flex min-h-12 items-center justify-between gap-3">
                    {item.code ? (
                      <Link href={`/product/${item.code}`} className="flex min-h-12 items-center text-primary underline">
                        {item.name}
                      </Link>
                    ) : (
                      item.name
                    )}
                    <span className="shrink-0 text-sm text-muted-foreground">{countPieces(item.qty)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {description && (
            <section aria-labelledby="about">
              <h2 id="about" className="text-lg font-semibold">
                الوصف
              </h2>
              <p className="mt-1 max-w-prose whitespace-pre-line wrap-anywhere">{description}</p>
            </section>
          )}
        </div>
      </div>

      {reviews.length > 0 && product.rating && (
        <section id="reviews" className="scroll-mt-20 pt-12 lg:pt-16">
          <SectionHeading note={`${product.rating.average} من 5، حسب ${countReviews(product.rating.count)}`}>
            آراء الزبونات
          </SectionHeading>
          <Reviews reviews={reviews} />
        </section>
      )}

      {related.length > 0 && (
        <section className="pt-12 lg:pt-16">
          <SectionHeading>{card.stock === "sold_out" ? "قطع مشابهة متوفرة" : "قد يعجبكِ أيضاً"}</SectionHeading>
          <ProductGrid cards={related} />
        </section>
      )}
    </div>
  )
}

function Reviews({ reviews }: { reviews: PublicReview[] }) {
  return (
    <ul className="max-w-3xl divide-y border-y">
      {reviews.map((review) => (
        <li key={review.id} className="flex flex-col gap-1 py-4">
          <Stars rating={review.rating} />
          {review.body && <p className="whitespace-pre-line wrap-anywhere">{review.body}</p>}
          <p className="text-sm text-muted-foreground">
            <bdi>{review.display_name}</bdi>، {reviewDay.format(Date.parse(review.created_at))}
          </p>
        </li>
      ))}
    </ul>
  )
}

const reviewDay = new Intl.DateTimeFormat("ar-DZ", {
  day: "numeric",
  month: "long",
  year: "numeric",
  numberingSystem: "latn",
  timeZone: "Africa/Algiers",
})

// Only what the database says: no price for a quote, no rating without published reviews.
function ProductJsonLd({
  product,
  price,
  soldOut,
}: {
  product: CatalogProduct
  price: number | null
  soldOut: boolean
}) {
  const description = clientText(product.description)
  // Search engines want an offer or a rating on a product.
  if (price === null && !product.rating) return null
  const ready = (product.stock_qty ?? 0) > 0
  const url = absoluteUrl(`/product/${product.code}`)
  return (
    <JsonLd
      data={{
        "@type": "Product",
        name: product.name,
        url,
        sku: String(product.code),
        brand: { "@type": "Brand", name: "Mery's LotuS" },
        ...(description && { description }),
        ...(product.images.length && { image: product.images.map((image) => productImageUrl(image.path)) }),
        ...(price !== null && {
          offers: {
            "@type": "Offer",
            url,
            price,
            priceCurrency: "DZD",
            ...(product.promotion?.ends_at && { priceValidUntil: product.promotion.ends_at }),
            availability: `https://schema.org/${soldOut ? "OutOfStock" : ready ? "InStock" : "MadeToOrder"}`,
          },
        }),
        ...(product.rating && {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating.average,
            reviewCount: product.rating.count,
          },
        }),
      }}
    />
  )
}
