// What the customer reads when sending fails, and where to take her to fix it.
import type { CouponResult, SubmitFailure } from "@/app/order/actions"
import { formatDZD } from "@/lib/format"
import type { CouponErrorCode } from "@/lib/rpc-types"
import { MESSAGES } from "@/lib/schemas/order"
import type { Step } from "@/components/order/step-progress"

export type ProblemReason = SubmitFailure | "network"

export type Problem = {
  message: string
  withoutContact?: string // the message when no WhatsApp number is set (it invites a message)
  step?: Step // where the fix is
  contact?: boolean // offer WhatsApp
  refresh?: boolean // the catalog on screen is out of date
  totals?: number // the total she had confirmed, shown beside the new one
}

const UNAVAILABLE: Problem = {
  message: "تعذّر إرسال الطلبية الآن. بياناتكِ محفوظة، أعيدي المحاولة بعد قليل.",
  contact: true,
}

// Deliberately says nothing about why.
const REFUSED: Problem = {
  message: "تعذّر إرسال الطلبية. يمكنكِ مراسلتنا مباشرة.",
  withoutContact: "تعذّر إرسال الطلبية. أعيدي المحاولة لاحقاً.",
  contact: true,
}

const CHANGED_PRODUCTS: Problem = {
  message: "تغيّرت بعض المنتجات منذ اختياركِ. راجعي طلبيتكِ ثم أعيدي الإرسال.",
  step: 1,
  refresh: true,
}

// Coupon refusals, by the coupon field and after a refused order.
export function couponMessage(result: Extract<CouponResult, { ok: false }>): string {
  switch (result.reason) {
    case "ML_COUPON_INVALID":
      return "هذا الكود غير صحيح أو غير مفعّل. تحققي من كتابته."
    case "ML_COUPON_EXPIRED":
      return "انتهت صلاحية هذا الكود."
    case "ML_COUPON_USED_UP":
      return "سبق استعمال هذا الكود ولم يعد متاحاً."
    case "ML_COUPON_MINIMUM":
      return result.min_subtotal
        ? `يُطبَّق هذا الكود ابتداءً من ${formatDZD(result.min_subtotal)} من المنتجات غير المخفّضة.`
        : "لم تبلغ طلبيتكِ الحد الأدنى لهذا الكود."
    case "ML_COUPON_NOT_APPLICABLE":
      return "لا يشمل الكود المنتجات المخفّضة والعلب."
    case "ML_COUPON_QUOTE":
      return "لا يُطبَّق الكود على المنتجات حسب الطلب."
    case "rate_limited":
      return "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً."
    case "unavailable":
      return "تعذّر التحقق من الكود. أعيدي المحاولة."
  }
}

const COUPON_REFUSALS = new Set<string>([
  "ML_COUPON_INVALID",
  "ML_COUPON_EXPIRED",
  "ML_COUPON_USED_UP",
  "ML_COUPON_MINIMUM",
  "ML_COUPON_NOT_APPLICABLE",
  "ML_COUPON_QUOTE",
])
export const isCouponRefusal = (reason: ProblemReason): reason is CouponErrorCode =>
  COUPON_REFUSALS.has(reason)

// A line that asks for more ready pieces than there are.
export function soldOutProblem(name?: string): Problem {
  return {
    message: name
      ? `الكمية المطلوبة من «${name}» غير متوفرة. أنقصي الكمية أو احذفي المنتج.`
      : "نفدت كمية أحد المنتجات. راجعي سلتكِ ثم أعيدي الإرسال.",
    step: 1,
    refresh: true,
  }
}

const PROBLEMS: Partial<Record<ProblemReason, Problem>> = {
  network: { message: "تعذّر الاتصال. تحققي من اتصال الإنترنت ثم أعيدي المحاولة. بياناتكِ محفوظة." },
  invalid: { message: "راجعي بيانات الطلبية ثم أعيدي المحاولة." },
  rate_limited: {
    message: "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً، أو راسلينا مباشرة.",
    withoutContact: "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً.",
    contact: true,
  },
  rejected: REFUSED,
  ML_SHOP_CLOSED: {
    message: "نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً.",
    contact: true,
    refresh: true,
  },
  ML_INVALID_PHONE: { message: MESSAGES.phone, step: 2 },
  ML_INVALID_CUSTOMER: { message: "راجعي الاسم وبيانات التواصل.", step: 2 },
  ML_INVALID_DELIVERY: { message: "راجعي الولاية والبلدية والعنوان.", step: 2 },
  ML_DELIVERY_UNAVAILABLE: {
    message: "التوصيل بهذه الطريقة غير متاح حالياً. اختاري طريقة أو ولاية أخرى.",
    step: 2,
    refresh: true,
  },
  ML_PRICE_CHANGED: {
    message: "تغيّر سعر طلبيتكِ. راجعي المجموع الجديد قبل الإرسال.",
    refresh: true,
  },
  ML_PRODUCT_UNAVAILABLE: CHANGED_PRODUCTS,
  ML_INVALID_OPTIONS: CHANGED_PRODUCTS,
  ML_INVALID_ITEMS: CHANGED_PRODUCTS,
  ML_INVALID_QTY: { message: "راجعي الكميات.", step: 1 },
  // The page was opened before the owner changed what the form offers.
  ML_CATALOG_HIDDEN: CHANGED_PRODUCTS,
  ML_PHOTO_REQUESTS_OFF: {
    message: "لم يعد الطلب بالصورة متاحاً. راجعي طلبيتكِ ثم أعيدي الإرسال، أو راسلينا مباشرة.",
    withoutContact: "لم يعد الطلب بالصورة متاحاً. راجعي طلبيتكِ ثم أعيدي الإرسال.",
    step: 1,
    contact: true,
    refresh: true,
  },
  ML_INVALID_PHOTO_REQUEST: { message: "راجعي وصف طلبكِ بالصورة.", step: 1 },
  ML_INVALID_EVENT_DATE: {
    message: "تاريخ المناسبة غير صالح. اختاري تاريخاً بعد اليوم.",
    step: 1,
  },
}

export function problemFor(reason: ProblemReason, hasContact: boolean): Problem {
  if (isCouponRefusal(reason)) {
    const why = couponMessage({ ok: false, reason, min_subtotal: null })
    return { message: `${why} راجعي المجموع الجديد قبل الإرسال.` }
  }
  const problem = PROBLEMS[reason] ?? UNAVAILABLE
  return !hasContact && problem.withoutContact
    ? { ...problem, message: problem.withoutContact }
    : problem
}
