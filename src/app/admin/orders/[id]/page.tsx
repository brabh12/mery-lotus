import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ReturnedStock, ReviewRequest } from "@/components/admin/orders/detail/after-delivery"
import { CustomerSection } from "@/components/admin/orders/detail/customer-section"
import { DeliverySection } from "@/components/admin/orders/detail/delivery-section"
import { DetailsSection } from "@/components/admin/orders/detail/details-section"
import { HistorySection } from "@/components/admin/orders/detail/history-section"
import { ItemsSection } from "@/components/admin/orders/detail/items-section"
import { MoneySection } from "@/components/admin/orders/detail/money-section"
import { OrderProvider } from "@/components/admin/orders/detail/order-context"
import { PaymentsSection } from "@/components/admin/orders/detail/payments-section"
import { PhotosSection } from "@/components/admin/orders/detail/photos-section"
import { StatusPanel } from "@/components/admin/orders/detail/status-panel"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDZD } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import {
  loadCatalogChoices,
  loadDeliveryChoices,
  loadOrderDetail,
  loadTemplates,
} from "@/lib/orders/queries"
import { isClosingStatus } from "@/lib/orders/status"
import { isUuid } from "@/lib/utils"

export const metadata: Metadata = { title: "تفاصيل الطلبية" }

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!isUuid(id)) notFound()

  const delivery = await loadDeliveryChoices(supabase)
  const [detail, catalog, templates, settings] = await Promise.all([
    loadOrderDetail(supabase, id, delivery),
    loadCatalogChoices(supabase),
    loadTemplates(supabase),
    supabase.from("settings").select("deposit_percent").maybeSingle().throwOnError(),
  ])
  if (!detail) notFound()

  const { order } = detail
  // A suggestion for the deposit field only (same rounding as the database rule).
  const depositPercent = settings.data?.deposit_percent ?? 0
  const suggestedDeposit = Math.ceil((order.subtotal * depositPercent) / 100)
  const handDelivery = order.wilaya_code === null
  // A line still waiting for its price: the total is not final yet.
  const unpriced = order.is_quote

  return (
    // The key keeps open sheets and optimistic values from carrying over to another order.
    <OrderProvider key={order.id} orderId={order.id} status={order.status}>
      <div className="max-w-2xl lg:max-w-none">
        <Link
          href="/admin/orders"
          className="-ms-2 mb-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-5 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
          الطلبيات
        </Link>

        {/* One column on phones, in this order. Two columns from lg. */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <StatusPanel
              customerName={order.customer_name}
              items={detail.items.map((item) => ({
                id: item.id,
                name: item.name_snapshot,
                qty: item.qty,
              }))}
              reference={order.ref}
              dueDate={order.due_date}
              today={detail.today}
              flags={{
                wedding: order.is_wedding,
                overpaid: detail.overpaid > 0 && !unpriced && !isClosingStatus(order.status),
                blacklisted: detail.isBlacklisted,
              }}
              paid={detail.paid}
              balance={detail.balance}
              overpaid={unpriced ? 0 : detail.overpaid}
              depositRequired={order.deposit_required}
              isQuote={order.is_quote}
              handDelivery={handDelivery}
            />
            {order.status === "delivered" && (
              <ReviewRequest
                name={order.customer_name}
                phone={order.customer_phone}
                reference={order.ref}
                token={order.review_token}
                reviewCount={detail.reviewCount}
              />
            )}
            {order.status === "returned" && (
              <ReturnedStock
                items={detail.items.flatMap((item) =>
                  item.product_id && item.stock_taken > 0
                    ? [{ id: item.id, productId: item.product_id, name: item.name_snapshot, pieces: item.stock_taken }]
                    : []
                )}
              />
            )}
            <CustomerSection
              customerId={order.customer_id}
              customer={{
                name: order.customer_name,
                phone: order.customer_phone,
                instagram: order.customer_instagram ?? "",
              }}
              templates={templates}
              values={{
                name: order.customer_name,
                // Unknown figures stay empty, so the template sheet asks for them.
                // No direction marks: the message may be copied and searched.
                ref: order.ref,
                total: unpriced ? "" : formatDZD(order.total),
                balance: unpriced || isClosingStatus(order.status) ? "" : formatDZD(detail.balance),
                date: order.due_date ? formatDate(order.due_date) : "",
              }}
            />
            <ItemsSection items={detail.items} catalog={catalog} />
            <MoneySection
              amounts={{
                subtotal: order.subtotal,
                deliveryFee: order.delivery_fee,
                discount: order.discount,
                total: order.total,
                depositRequired: order.deposit_required,
                paid: detail.paid,
                balance: detail.balance,
                overpaid: unpriced ? 0 : detail.overpaid,
              }}
              suggestedDeposit={suggestedDeposit}
              depositPercent={depositPercent}
              closed={isClosingStatus(order.status)}
              unpriced={unpriced}
              couponCode={order.coupon_code}
            />
            <PaymentsSection
              payments={detail.payments}
              today={detail.today}
              paid={detail.paid}
              balance={detail.balance}
              depositRequired={order.deposit_required}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <DeliverySection
              delivery={{
                wilaya_code: order.wilaya_code,
                commune_id: order.commune_id,
                delivery_type: order.delivery_type,
                delivery_company_id: order.delivery_company_id,
                address: order.address ?? "",
                delivery_fee: order.delivery_fee,
                tracking_number: order.tracking_number ?? "",
              }}
              wilayaName={detail.wilayaName}
              communeName={detail.communeName}
              companyName={detail.companyName}
              choices={delivery}
            />
            <DetailsSection
              details={{
                due_date: order.due_date ?? "",
                is_wedding: order.is_wedding,
                event_date: order.event_date ?? "",
                guest_count: order.guest_count,
                theme_notes: order.theme_notes ?? "",
                notes: order.notes ?? "",
                internal_notes: order.internal_notes ?? "",
              }}
              createdAt={order.created_at}
              source={order.source}
              photoRequest={order.photo_request}
            />
            <PhotosSection attachments={detail.attachments} />
            <HistorySection history={detail.history} />
          </div>
        </div>
      </div>
    </OrderProvider>
  )
}
