"use client"

import { Trash2 } from "lucide-react"
import { useState } from "react"

import { deleteCoupon, saveCoupon } from "@/app/admin/offers/actions"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { MoneyField, NumberField, SwitchField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { AnnounceSwitch, announcedToast } from "@/components/admin/offers/announce-switch"
import { WindowFields, windowDefaults } from "@/components/admin/offers/window-fields"
import { couponMessage } from "@/lib/admin/offers/messages"
import type { Coupon } from "@/lib/admin/offers/types"
import { lastDay } from "@/lib/schemas/offer-window"
import { couponSchema, HIGH_PERCENT, normalizeCouponCode, parseOfferValue } from "@/lib/schemas/offers"

export function CouponSheet({ coupon, onClose }: { coupon: Coupon | null; onClose: () => void }) {
  const [newId] = useState(() => crypto.randomUUID())
  const { form, onSubmit, pending } = useSchemaForm(couponSchema, {
    defaults: {
      id: coupon?.id ?? newId,
      is_new: coupon === null,
      code: coupon?.code ?? "",
      kind: coupon?.kind ?? "percent",
      value: coupon ? String(coupon.value) : "",
      min_subtotal: coupon?.min_subtotal ? String(coupon.min_subtotal) : "",
      max_uses: coupon?.max_uses ? String(coupon.max_uses) : "",
      once_per_phone: coupon?.once_per_phone ?? true,
      ...windowDefaults(coupon ?? undefined),
      announce: false,
      announce_message: null,
    },
    action: (values) => saveCoupon({ ...values, announce_message: values.announce_message ?? suggestion }),
    success: ({ announced, stopped }) => announcedToast(coupon ? "حُفظ الكود" : "أُضيف الكود", announced, stopped),
    onSuccess: onClose,
  })
  const { control, setValue } = form
  const values = form.watch()
  const isPercent = values.kind === "percent"
  const percent = isPercent ? parseOfferValue(true, values.value) : null
  const suggestion = couponMessage(normalizeCouponCode(values.code).slice(0, 20) || "…", lastDay(values))

  return (
    <FormSheet
      onClose={onClose}
      title={coupon ? "تعديل الكود" : "كود تخفيض جديد"}
      submitLabel={coupon ? "حفظ التعديلات" : "إضافة الكود"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        coupon ? (
          coupon.uses > 0 ? (
            <p className="text-sm text-muted-foreground">
              استُعمل هذا الكود في طلبيات، فلا يُحذف. يمكنكِ إيقافه من القائمة.
            </p>
          ) : (
            <ConfirmButton
              title={`حذف الكود ${coupon.code}؟`}
              description="لن يُقبل هذا الكود بعد الآن."
              action={() => deleteCoupon({ id: coupon.id })}
              success="حُذف الكود"
              onSuccess={onClose}
              className={dangerTrigger}
            >
              <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
              حذف الكود
            </ConfirmButton>
          )
        ) : null
      }
    >
      <TextField
        control={control}
        name="code"
        label="الكود"
        dir="ltr"
        placeholder="EID10"
        description="حروف لاتينية وأرقام، من 3 إلى 20. الأسهل في الكتابة أقصرها."
        maxLength={24}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <ChoiceChips
        name="coupon-kind"
        legend="نوع التخفيض"
        options={[
          { value: "percent", label: "نسبة مئوية" },
          { value: "amount", label: "مبلغ ثابت" },
        ]}
        value={values.kind}
        onChange={(kind) => {
          setValue("kind", kind, { shouldDirty: true })
          setValue("value", "") // 20% must never become 20 dinars
        }}
      />
      <NumberField
        control={control}
        name="value"
        label={isPercent ? "نسبة التخفيض" : "مبلغ التخفيض"}
        suffix={isPercent ? "%" : "دج"}
        description={
          percent !== null && percent > HIGH_PERCENT ? (
            <span className="text-warning">نسبة عالية. تأكدي أنها تغطي تكلفة المواد ووقتكِ.</span>
          ) : (
            "لا يشمل المنتجات المخفّضة والعلب والتوصيل."
          )
        }
      />
      <MoneyField control={control} name="min_subtotal" label="أقل مبلغ للطلبية" optional />
      <WindowFields form={form} />
      <NumberField
        control={control}
        name="max_uses"
        label="عدد مرات الاستعمال"
        suffix="مرة"
        optional
        description="اتركيه فارغاً إن لم يكن له حد."
      />
      <SwitchField
        control={control}
        name="once_per_phone"
        label="مرة واحدة لكل زبونة"
        description="حسب رقم الهاتف."
      />
      {coupon ? null : <AnnounceSwitch form={form} suggestion={suggestion} />}
    </FormSheet>
  )
}
