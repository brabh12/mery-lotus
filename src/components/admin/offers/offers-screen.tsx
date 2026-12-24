"use client"

import { Copy, Link2, Megaphone, Plus, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useLayoutEffect, useState } from "react"
import { toast } from "sonner"

import { setAnnouncementActive, setCouponActive, setPromotionActive } from "@/app/admin/offers/actions"
import { useOrigin } from "@/components/admin/copy-button"
import { EmptyState } from "@/components/admin/empty-state"
import { AnnouncementSheet, type AnnouncementDraft } from "@/components/admin/offers/announcement-sheet"
import { CouponSheet } from "@/components/admin/offers/coupon-sheet"
import { DiscountSheet } from "@/components/admin/offers/discount-sheet"
import { OfferCard } from "@/components/admin/offers/offer-card"
import { PageHeader } from "@/components/admin/page-header"
import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { primaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countProducts, countTimes } from "@/lib/admin/count"
import {
  announcementPresets,
  couponInstagramText,
  couponMessage,
  discountMessage,
  linkTargetName,
} from "@/lib/admin/offers/messages"
import type { OffersData } from "@/lib/admin/offers/queries"
import type { Announcement, Coupon, OfferTab, OfferTargets, Promotion } from "@/lib/admin/offers/types"
import { formatNumber } from "@/lib/format"
import { shopDate } from "@/lib/format-date"
import { linkValue } from "@/lib/schemas/announcements"
import { cn } from "@/lib/utils"

const TABS: Record<OfferTab, { label: string; add: string }> = {
  announcements: { label: "الإعلانات", add: "إعلان جديد" },
  discounts: { label: "التخفيضات", add: "تخفيض جديد" },
  coupons: { label: "أكواد التخفيض", add: "كود جديد" },
}
const hrefOf = (tab: OfferTab) => (tab === "announcements" ? "/admin/offers" : `/admin/offers?tab=${tab}`)

type Sheet =
  | { kind: "announcements"; item: Announcement | null; draft?: AnnouncementDraft }
  | { kind: "discounts"; item: Promotion | null }
  | { kind: "coupons"; item: Coupon | null }

export function OffersScreen({
  announcements,
  promotions,
  coupons,
  targets,
  tab,
  initialNew,
}: OffersData & {
  tab: OfferTab
  initialNew: boolean // the "+" sheet's route: the add form opens at once
}) {
  const router = useRouter()
  const origin = useOrigin()
  const [sheet, setSheet] = useState<Sheet | null>(initialNew ? { kind: tab, item: null } : null)

  // Runs again when Next shows this preserved page: the "+" address opens the form every time.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialNew) setSheet({ kind: tab, item: null })
  }, [initialNew, tab])

  // Opened from "+", the add form has its own address: leaving it returns to the list.
  function closeSheet() {
    setSheet(null)
    if (initialNew) router.replace(hrefOf(tab))
  }

  // Customers see the running announcement that started last.
  const live = announcements.find((entry) => entry.state === "running") ?? null
  const isEmpty = { announcements, discounts: promotions, coupons }[tab].length === 0

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setSheet({ kind: tab, item: null })}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      {TABS[tab].add}
    </Button>
  )

  function announce(message: string, ends_at: string | null) {
    setSheet({
      kind: "announcements",
      item: null,
      draft: { message, link: "offers", end: ends_at ? "date" : "none", end_date: ends_at ? shopDate(ends_at) : "" },
    })
  }

  async function copyInstagram(coupon: Coupon) {
    try {
      await navigator.clipboard.writeText(couponInstagramText(coupon, origin))
      toast.success("نُسخ النص. ألصقيه في إنستغرام.")
    } catch {
      toast.error("تعذّر النسخ. أعيدي المحاولة.")
    }
  }

  const announceButton = (name: string, onClick: () => void) => (
    <button type="button" className={textButton} onClick={onClick}>
      <Megaphone aria-hidden className="size-4" strokeWidth={1.75} />
      نشر إعلان
      <span className="sr-only"> عن {name}</span>
    </button>
  )

  return (
    <div className="max-w-2xl">
      <PageHeader title="العروض" back={{ href: "/admin/more", label: "المزيد" }} />

      <nav aria-label="أنواع العروض" className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-2 p-0.5">
          {(Object.keys(TABS) as OfferTab[]).map((entry) => (
            <li key={entry}>
              <Link href={hrefOf(entry)} aria-current={entry === tab ? "page" : undefined} className={chipClass(entry === tab)}>
                {TABS[entry].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {isEmpty ? <Empty tab={tab} action={addButton} /> : <div className="mb-4">{addButton}</div>}

      <ul className="flex flex-col gap-3 empty:hidden">
        {tab === "announcements" &&
          announcements.map((item) => (
            <OfferCard
              key={item.id}
              offer={item}
              title={item.message}
              name={`إعلان «${item.message}»`}
              toggle={setAnnouncementActive}
              onEdit={() => setSheet({ kind: "announcements", item })}
              actions={
                <button
                  type="button"
                  className={textButton}
                  onClick={() =>
                    setSheet({
                      kind: "announcements",
                      item: null,
                      draft: { message: item.message, link: linkValue(item.link_kind, item.link_id) },
                    })
                  }
                >
                  <RotateCcw aria-hidden className="size-4" strokeWidth={1.75} />
                  استعماله من جديد
                </button>
              }
            >
              <LinkLine announcement={item} targets={targets} />
              {item.state === "running" ? (
                <p className="text-sm">
                  {item.id === live?.id ? "تراه الزبونات الآن." : "يعود للظهور بعد انتهاء الإعلان الأحدث منه."}
                </p>
              ) : null}
            </OfferCard>
          ))}

        {tab === "discounts" &&
          promotions.map((item) => (
            <OfferCard
              key={item.id}
              offer={item}
              title={item.name}
              name={`«${item.name}»`}
              toggle={setPromotionActive}
              onEdit={() => setSheet({ kind: "discounts", item })}
              actions={
                item.state === "running"
                  ? announceButton(`«${item.name}»`, () =>
                      announce(
                        discountMessage(item, item.ends_at ? shopDate(item.ends_at) : "", targets),
                        item.ends_at
                      )
                    )
                  : null
              }
            >
              <p>
                {item.kind === "percent" ? (
                  <>
                    تخفيض <bdi dir="ltr">{formatNumber(item.value)}%</bdi>
                  </>
                ) : (
                  <>
                    السعر الجديد: <Money amount={item.value} />
                  </>
                )}
                {" · "}
                {coverage(item, targets)}
              </p>
            </OfferCard>
          ))}

        {tab === "coupons" &&
          coupons.map((item) => (
            <OfferCard
              key={item.id}
              offer={item}
              title={<bdi dir="ltr">{item.code}</bdi>}
              name={`الكود ${item.code}`}
              toggle={setCouponActive}
              onEdit={() => setSheet({ kind: "coupons", item })}
              actions={
                item.state === "running" ? (
                  <>
                    {announceButton(`الكود ${item.code}`, () =>
                      announce(couponMessage(item.code, item.ends_at ? shopDate(item.ends_at) : ""), item.ends_at)
                    )}
                    <button type="button" className={textButton} onClick={() => copyInstagram(item)}>
                      <Copy aria-hidden className="size-4" strokeWidth={1.75} />
                      نسخ نص لإنستغرام
                    </button>
                  </>
                ) : null
              }
            >
              <p>
                تخفيض{" "}
                {item.kind === "percent" ? (
                  <bdi dir="ltr">{formatNumber(item.value)}%</bdi>
                ) : (
                  <Money amount={item.value} />
                )}
                {item.min_subtotal > 0 ? (
                  <>
                    {" "}
                    للطلبيات ابتداءً من <Money amount={item.min_subtotal} />
                  </>
                ) : null}
              </p>
              <CouponUses coupon={item} />
            </OfferCard>
          ))}
      </ul>

      {sheet?.kind === "announcements" ? (
        <AnnouncementSheet
          key={sheet.item?.id ?? "new"}
          announcement={sheet.item}
          draft={sheet.draft}
          live={live}
          presets={announcementPresets(targets, promotions, coupons)}
          targets={targets}
          onClose={closeSheet}
        />
      ) : null}
      {sheet?.kind === "discounts" ? (
        <DiscountSheet
          promotion={sheet.item}
          running={promotions.filter((entry) => entry.state === "running")}
          targets={targets}
          onClose={closeSheet}
        />
      ) : null}
      {sheet?.kind === "coupons" ? <CouponSheet coupon={sheet.item} onClose={closeSheet} /> : null}
    </div>
  )
}

function Empty({ tab, action }: { tab: OfferTab; action: React.ReactNode }) {
  const text = {
    announcements: ["لا إعلانات بعد", "الإعلان شريط في أعلى المتجر: تشكيلة جديدة أو عرض أو آخر موعد للطلب."],
    discounts: ["لا تخفيضات بعد", "اختاري المنتجات والنسبة، ويظهر السعر الجديد في المتجر فوراً وينتهي وحده."],
    coupons: ["لا أكواد بعد", "كود تكتبه الزبونة عند الطلب، تنشرينه في إنستغرام أو ترسلينه لمن تريدين."],
  }[tab]
  return <EmptyState title={text[0]} description={text[1]} action={action} />
}

function LinkLine({ announcement, targets }: { announcement: Announcement; targets: OfferTargets }) {
  const { link_kind, link_id } = announcement
  if (link_kind === "none") return null
  const page = { offers: "صفحة العروض", ready: "القطع الجاهزة", photo: "الطلب بالصورة" }[link_kind as string]
  const target = page ?? linkTargetName(linkValue(link_kind, link_id), targets)
  return (
    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
      <Link2 aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
      {target ? `يفتح: ${target}` : "الصفحة التي كان يفتحها لم تعد متاحة."}
    </p>
  )
}

function coverage(promotion: Promotion, targets: OfferTargets): string {
  if (promotion.scope === "category") {
    return targets.categories.find((entry) => entry.id === promotion.category_id)?.name ?? "فئة محذوفة"
  }
  const [only] = promotion.product_ids
  return promotion.product_ids.length === 1
    ? (targets.products.find((entry) => entry.id === only)?.name ?? "منتج واحد")
    : countProducts(promotion.product_ids.length)
}

function CouponUses({ coupon }: { coupon: Coupon }) {
  const { uses, max_uses } = coupon
  const full = max_uses !== null && uses >= max_uses
  return (
    <p className={cn("text-sm", full ? "font-medium text-warning" : "text-muted-foreground")}>
      {uses === 0 ? countTimes(0) : `استُعمل ${countTimes(uses)}`}
      {max_uses !== null ? `، والحد ${formatNumber(max_uses)}` : ""}
      {full ? "، ولم يعد يُقبل" : ""}
      {coupon.once_per_phone ? " · مرة لكل زبونة" : ""}
    </p>
  )
}
