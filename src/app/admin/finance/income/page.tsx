// The payments behind المداخيل: everything received in the period, refunds taken away.
import { Check } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { RecordRow, RecordsPage } from "@/components/admin/finance/records"
import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { pageParam, param } from "@/lib/admin/search-params"
import { requireAdmin } from "@/lib/auth/admin"
import { formatDate, shopToday } from "@/lib/format-date"
import { financeHref, parsePeriod, periodLabel } from "@/lib/finance/period"
import { loadBreakdown, loadPayments, loadSummary } from "@/lib/finance/queries"
import { countPayments } from "@/lib/finance/text"
import { PAYMENT_KINDS, PAYMENT_METHODS } from "@/lib/orders/status"
import type { PaymentMethod } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "المداخيل" }

const isMethod = (value: string): value is PaymentMethod => Object.hasOwn(PAYMENT_METHODS, value)

export default async function IncomePage({ searchParams }: PageProps<"/admin/finance/income">) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const period = parsePeriod(params, shopToday())
  const page = pageParam(params)
  const asked = param(params, "method")
  const method = isMethod(asked) ? asked : null

  const [summary, breakdown, payments] = await Promise.all([
    loadSummary(supabase, period),
    loadBreakdown(supabase, period),
    loadPayments(supabase, period, method, page),
  ])

  // A page past the end reports no count; the unfiltered one is known from the summary anyway.
  const matching = method ? payments.count : summary.payments_count

  const href = (to: PaymentMethod | null, toPage = 1) =>
    financeHref("/income", period, {
      ...(to ? { method: to } : {}),
      ...(toPage > 1 ? { page: String(toPage) } : {}),
    })

  const methods = breakdown.income_by_method.map((row) => row.method)
  if (method && !methods.includes(method)) methods.push(method)
  // A method whose receipts and refunds cancel out is absent from the breakdown: its total is 0.
  const total = method
    ? (breakdown.income_by_method.find((row) => row.method === method)?.amount ?? 0)
    : summary.income

  return (
    <RecordsPage
      title="المداخيل"
      description={periodLabel(period)}
      period={period}
      total={total}
      totalNote={
        <>
          {matching > 0 ? countPayments(matching) : page > 1 ? null : "لا دفعات"}
          {!method && summary.refunds > 0 && (
            <>
              : المقبوض <Money amount={summary.income_gross} />، والمسترجع{" "}
              <Money amount={summary.refunds} />
            </>
          )}
        </>
      }
      filters={
        methods.length > 0 && (
          <nav aria-label="طريقة الدفع" className="mb-4">
            <ul className="flex flex-wrap gap-2">
              {[null, ...methods].map((option) => {
                const current = option === method
                return (
                  <li key={option ?? "all"}>
                    <Link
                      href={href(option)}
                      aria-current={current ? "true" : undefined}
                      className={chipClass(current)}
                    >
                      {current && <Check aria-hidden className="size-4" strokeWidth={1.75} />}
                      {option ? PAYMENT_METHODS[option] : "كل الطرق"}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        )
      }
      count={payments.count}
      page={page}
      pageHref={(to) => href(method, to)}
      emptyMessage="لا دفعات مستلمة في هذه الفترة."
    >
      {payments.rows.map((payment) => {
        const refund = payment.kind === "refund"
        return (
          <RecordRow
            key={payment.id}
            href={
              payment.order
                ? `/admin/orders/${payment.order.id}`
                : payment.booking
                  ? `/admin/workshops/${payment.booking.workshop_id}`
                  : "/admin/workshops"
            }
            title={<bdi>{payment.order?.customer_name ?? payment.booking?.name}</bdi>}
            amount={
              <Money
                amount={refund ? -payment.amount : payment.amount}
                className={cn(refund && "text-destructive")}
              />
            }
          >
            <span className={cn(refund && "font-medium text-destructive")}>
              {PAYMENT_KINDS[payment.kind]}
            </span>
            <span>{PAYMENT_METHODS[payment.method]}</span>
            <span>{formatDate(payment.received_at)}</span>
            {payment.order ? (
              <bdi dir="ltr" className="tabular-nums">
                {payment.order.ref}
              </bdi>
            ) : (
              <span>
                ورشة: <bdi>{payment.booking?.workshop_title}</bdi>
              </span>
            )}
          </RecordRow>
        )
      })}
    </RecordsPage>
  )
}
