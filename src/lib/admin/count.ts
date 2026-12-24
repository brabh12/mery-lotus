// Arabic plural forms for counts shown in the admin (docs/DESIGN.md).
import { counter } from "@/lib/format"

export const countProducts = counter({
  zero: "لا منتجات", one: "منتج واحد", two: "منتجان", few: "منتجات", many: "منتجاً", other: "منتج",
})
export const countWilayas = counter({
  zero: "لا ولايات", one: "ولاية واحدة", two: "ولايتان", few: "ولايات", many: "ولاية",
})
export const countCommunes = counter({
  zero: "لا بلديات", one: "بلدية واحدة", two: "بلديتان", few: "بلديات", many: "بلدية",
})
export const countCompanies = counter({
  zero: "لا شركات", one: "شركة واحدة", two: "شركتان", few: "شركات", many: "شركة",
})
export const countTemplates = counter({
  zero: "لا قوالب", one: "قالب واحد", two: "قالبان", few: "قوالب", many: "قالباً", other: "قالب",
})
export const countAdmins = counter({
  zero: "لا حسابات", one: "حساب واحد", two: "حسابان", few: "حسابات", many: "حساباً", other: "حساب",
})
export const countChanges = counter({
  zero: "لا تعديلات", one: "تعديل واحد", two: "تعديلان", few: "تعديلات", many: "تعديلاً", other: "تعديل",
})
export const countExpenses = counter({
  zero: "لا مصاريف", one: "مصروف واحد", two: "مصروفان", few: "مصاريف", many: "مصروفاً", other: "مصروف",
})
export const countCustomers = counter({
  zero: "لا زبونات", one: "زبونة واحدة", two: "زبونتان", few: "زبونات", many: "زبونةً", other: "زبونة",
})
export const countReviews = counter({
  zero: "لا تقييمات", one: "تقييم واحد", two: "تقييمان", few: "تقييمات", many: "تقييماً", other: "تقييم",
})
// After "استُعمل": "لم يُستعمل", "مرة واحدة", "3 مرات".
export const countTimes = counter({
  zero: "لم يُستعمل بعد", one: "مرة واحدة", two: "مرتين", few: "مرات", many: "مرة",
})
