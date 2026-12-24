// Messages shared by admin actions. Section-specific ones live next to their action.
export const ADMIN_MESSAGES = {
  invalid: "تعذّر الحفظ. راجعي الحقول ثم أعيدي المحاولة.",
  unavailable: "تعذّر الحفظ. تحققي من اتصال الإنترنت ثم أعيدي المحاولة.",
  duplicate: "هذا الاسم مستعمل من قبل.",
  inUse: "تعذّر الحذف لأن سجلات أخرى مرتبطة بهذا العنصر.",
  outOfRange: "إحدى القيم خارج الحدود المسموحة.",
  invalidBundle: "تتكوّن العلبة من منتجات عادية لها سعر، ولا تحتوي على علبة أخرى.",
  notFound: "لم يعد هذا العنصر موجوداً. حدّثي الصفحة.",
} as const
