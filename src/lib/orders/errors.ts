// What an admin order action can answer, and what the owner reads when it fails.

const MESSAGES = {
  // Raised by the database functions (supabase/migrations/..._admin_orders.sql and triggers).
  ML_ORDER_NOT_FOUND: "لم تعد هذه الطلبية موجودة.",
  ML_CONFIRM_REQUIRED: "صارت الطلبية مُسلّمة. حُدِّثت الصفحة، أعيدي التعديل ثم أكّديه.",
  ML_STATUS_CONFLICT: "تغيّرت حالة الطلبية من مكان آخر. حُدِّثت الصفحة، تحققي منها ثم أعيدي المحاولة.",
  ML_REFUND_TOO_HIGH: "مبلغ الاسترجاع أكبر من المبلغ المدفوع.",
  ML_DISCOUNT_TOO_HIGH: "الخصم أكبر من مجموع المنتجات والتوصيل.",
  ML_LAST_ITEM: "تحتاج الطلبية إلى منتج واحد على الأقل. إن لم تعد مطلوبة، يمكنكِ إلغاؤها.",
  ML_PRODUCT_UNAVAILABLE: "هذا المنتج لم يعد موجوداً.",
  ML_INVALID_OPTIONS: "خيارات المنتج تغيّرت. حدّثي الصفحة ثم اختاريها من جديد.",
  ML_INVALID_ITEMS: "تحققي من المنتجات (30 سطراً على الأكثر).",
  ML_INVALID_QTY: "الكمية من 1 إلى 1000.",
  ML_INVALID_PRICE: "اكتبي المبلغ بالدينار دون فواصل عشرية.",
  ML_INVALID_PHONE: "أدخلي رقم هاتف صحيحاً يبدأ بـ 0.",
  ML_INVALID_CUSTOMER: "تحققي من اسم الزبونة وحسابها.",
  ML_INVALID_DELIVERY: "تحققي من الولاية والبلدية وشركة التوصيل.",
  ML_INVALID_EVENT_DATE: "تحققي من تاريخ المناسبة.",
  ML_INVALID_PAYLOAD: "تحققي من الحقول ثم أعيدي المحاولة.",
  ML_FORBIDDEN: "هذا الحساب لا يملك صلاحية التعديل.",
  // Raised by the server actions.
  invalid: "تحققي من الحقول ثم أعيدي المحاولة.",
  refunded_payment: "سُجّل استرجاع يعتمد على هذه الدفعة. احذفي الاسترجاع أولاً، ثم احذفي الدفعة.",
  deposit_too_high: "العربون المطلوب أكبر من مجموع الطلبية بعد الخصم.",
  // A database rule refused the row (23503 / 23505 / 23514), often because of a change made elsewhere.
  refused: "رُفض الحفظ لأن بعض البيانات تغيّرت أو لم تعد صالحة. حُدِّثت الصفحة، تحققي من الحقول ثم أعيدي المحاولة.",
  upload: "تعذّر رفع الملف. تحققي من اتصال الإنترنت ثم أعيدي المحاولة.",
  unavailable: "تعذّر الحفظ. تحققي من اتصال الإنترنت ثم أعيدي المحاولة.",
} as const

export type OrderErrorCode = keyof typeof MESSAGES

export type ActionFailure = { ok: false; error: OrderErrorCode }
export type ActionResult<T = null> = { ok: true; data: T } | ActionFailure

export function orderErrorMessage(code: OrderErrorCode): string {
  return MESSAGES[code]
}

const REFUSED_DB_CODES = new Set(["23503", "23505", "23514"]) // foreign key, unique, check

export function toErrorCode(
  error: { message?: string; code?: string } | null | undefined
): OrderErrorCode {
  const message = error?.message ?? ""
  if (Object.hasOwn(MESSAGES, message)) return message as OrderErrorCode
  return REFUSED_DB_CODES.has(error?.code ?? "") ? "refused" : "unavailable"
}

// The codes after which the page on screen is out of date.
export function isStale(code: OrderErrorCode): boolean {
  return (
    code === "ML_CONFIRM_REQUIRED" ||
    code === "ML_STATUS_CONFLICT" ||
    code === "ML_ORDER_NOT_FOUND" ||
    code === "ML_INVALID_OPTIONS" ||
    code === "refused"
  )
}
