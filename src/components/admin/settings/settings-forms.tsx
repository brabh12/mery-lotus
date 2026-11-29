"use client"

import { useWatch } from "react-hook-form"

import { saveDeposit, saveIdentity, saveIntake, savePayment } from "@/app/admin/settings/actions"
import { SubmitButton } from "@/components/admin/forms/buttons"
import {
  MoneyField,
  NumberField,
  SwitchField,
  TextareaField,
  TextField,
} from "@/components/admin/forms/fields"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { Money } from "@/components/money"
import { FieldGroup } from "@/components/ui/field"
import { parseWholeNumber } from "@/lib/schemas/fields"
import {
  depositSchema,
  identitySchema,
  intakeSchema,
  paymentSchema,
  type DepositValues,
  type IdentityValues,
  type IntakeValues,
  type PaymentValues,
} from "@/lib/schemas/settings"

// The settings pages key each form by its stored values, so a save brings it back fresh.
const SHEET = "rounded-2xl border bg-card p-4"
const SAVE = "mt-4 w-full"

export function IdentityForm({ defaults }: { defaults: IdentityValues }) {
  const { form, onSubmit, pending } = useSchemaForm(identitySchema, {
    defaults,
    action: saveIdentity,
    success: "حُفظت الهوية",
  })
  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup className={SHEET}>
        <TextField control={form.control} name="shop_name" label="اسم المتجر" maxLength={80} autoComplete="off" />
        <TextField
          control={form.control}
          name="whatsapp_number"
          label="رقم واتساب المتجر"
          optional
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoComplete="off"
          description="تراسلكِ الزبونة عليه بعد إرسال الطلبية. بلا رقم لا يظهر زر واتساب."
        />
      </FieldGroup>
      <SubmitButton pending={pending} className={SAVE}>حفظ التعديلات</SubmitButton>
    </form>
  )
}

const EXAMPLE_SUBTOTAL = 10_000

export function DepositForm({ defaults }: { defaults: DepositValues }) {
  const { form, onSubmit, pending } = useSchemaForm(depositSchema, {
    defaults,
    action: saveDeposit,
    success: "حُفظت قواعد العربون",
  })
  const percent = parseWholeNumber(useWatch({ control: form.control, name: "deposit_percent" }))

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup className={SHEET}>
        <NumberField control={form.control} name="deposit_percent" label="نسبة العربون" suffix="%" />
        {percent !== null && percent <= 100 ? (
          <p className="-mt-3 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground" aria-live="polite">
            {percent === 0 ? (
              "لن يُطلب أي عربون."
            ) : (
              <>
                مثال: على منتجات بقيمة <Money amount={EXAMPLE_SUBTOTAL} /> يكون العربون{" "}
                <Money amount={Math.ceil((EXAMPLE_SUBTOTAL * percent) / 100)} />، دون احتساب التوصيل.
              </>
            )}
          </p>
        ) : null}
        <MoneyField
          control={form.control}
          name="deposit_min_subtotal"
          label="يُطلب العربون ابتداءً من"
          description="قيمة المنتجات في الطلبية. اكتبي 0 ليُطلب من كل الطلبيات."
        />
        <SwitchField
          control={form.control}
          name="deposit_always_wedding"
          label="العربون إلزامي لطلبيات الأعراس"
          description="يُطلب العربون منها حتى لو كانت أقل من هذه القيمة."
        />
      </FieldGroup>
      <p className="mt-3 text-sm text-muted-foreground">
        تسري القواعد على الطلبيات القادمة. طلبات التسعيرة تحددين عربونها بعد التسعير.
      </p>
      <SubmitButton pending={pending} className={SAVE}>حفظ التعديلات</SubmitButton>
    </form>
  )
}

export function PaymentForm({ defaults }: { defaults: PaymentValues }) {
  const { form, onSubmit, pending } = useSchemaForm(paymentSchema, {
    defaults,
    action: savePayment,
    success: "حُفظت معلومات الدفع",
  })
  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup className={SHEET}>
        <TextareaField
          control={form.control}
          name="payment_info"
          label="طريقة دفع العربون"
          optional
          rows={7}
          description="تقرأها الزبونة كما تكتبينها: رقم حساب CCP أو BaridiMob واسم صاحبة الحساب وما ترسله بعد الدفع."
        />
      </FieldGroup>
      <SubmitButton pending={pending} className={SAVE}>حفظ التعديلات</SubmitButton>
    </form>
  )
}

export function IntakeForm({ defaults }: { defaults: IntakeValues }) {
  const { form, onSubmit, pending } = useSchemaForm(intakeSchema, {
    defaults,
    action: saveIntake,
    success: "حُفظت التعديلات",
  })
  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup className={SHEET}>
        <TextareaField
          control={form.control}
          name="closed_message"
          label="رسالة التوقف"
          optional
          rows={3}
          description="تظهر للزبونات حين يكون استقبال الطلبيات متوقفاً."
        />
        <NumberField
          control={form.control}
          name="default_prep_days"
          label="مدة التحضير المعتادة"
          suffix="يوم"
          description="تُقترح عند إضافة منتج جديد. لكل منتج مدته."
        />
        <NumberField
          control={form.control}
          name="wedding_ready_days_before"
          label="هامش التجهيز قبل العرس"
          suffix="يوم"
          description="تكون طلبية العرس جاهزة قبل تاريخ المناسبة بهذه المدة."
        />
      </FieldGroup>
      <SubmitButton pending={pending} className={SAVE}>حفظ التعديلات</SubmitButton>
    </form>
  )
}
