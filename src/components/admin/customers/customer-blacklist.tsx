"use client"

import { Ban, ShieldCheck } from "lucide-react"
import { useLayoutEffect, useState } from "react"

import { blockCustomer, unblockCustomer } from "@/app/admin/customers/actions"
import { ConfirmButton } from "@/components/admin/forms/confirm-button"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { TextareaField } from "@/components/admin/forms/fields"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { Section } from "@/components/admin/orders/detail/section"
import { FlagBadges } from "@/components/admin/orders/status-chip"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { blockCustomerSchema } from "@/lib/schemas/customers"
import { cn } from "@/lib/utils"

// Blacklist: the order form refuses this phone politely. Blocking asks for a reason; lifting
// the block asks for confirmation.
export function CustomerBlacklist({
  customerId,
  isBlacklisted,
  reason,
}: {
  customerId: string
  isBlacklisted: boolean
  reason: string
}) {
  const [blocking, setBlocking] = useState(false)
  useLayoutEffect(() => () => setBlocking(false), [])

  return (
    <Section title="الحظر">
      {isBlacklisted ? (
        <>
          <FlagBadges flags={{ blacklisted: true }} />
          <p className="mt-3 text-pretty">
            لا يقبل النموذج العام طلباتها، ويبقى بإمكانكِ تسجيل طلبية يدوياً.
          </p>
          {reason ? (
            <p className="mt-2 text-sm text-muted-foreground">
              السبب: <span className="text-foreground wrap-anywhere">{reason}</span>
            </p>
          ) : null}
          <div className="mt-4">
            <ConfirmButton
              title="رفع الحظر عن الزبونة؟"
              description="تقبل النموذج العام طلباتها من جديد."
              confirmLabel="رفع الحظر"
              confirmIcon={ShieldCheck}
              destructive={false}
              action={() => unblockCustomer({ id: customerId })}
              success="رُفع الحظر"
              variant="outline"
              className={cn(outlineButton, "gap-2")}
            >
              <ShieldCheck aria-hidden className="size-5" strokeWidth={1.75} />
              رفع الحظر
            </ConfirmButton>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            الزبونة غير محظورة. الحظر يمنعها من الطلب عبر النموذج العام فقط.
          </p>
          <div className="mt-4">
            <Button
              type="button"
              variant="outline"
              className={cn(outlineButton, "gap-2")}
              onClick={() => setBlocking(true)}
            >
              <Ban aria-hidden className="size-5" strokeWidth={1.75} />
              حظر الزبونة
            </Button>
          </div>
        </>
      )}
      {blocking ? <BlockSheet customerId={customerId} onClose={() => setBlocking(false)} /> : null}
    </Section>
  )
}

function BlockSheet({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(blockCustomerSchema, {
    defaults: { id: customerId, reason: "" },
    action: blockCustomer,
    success: "حُظرت الزبونة",
    onSuccess: onClose,
  })

  return (
    <FormSheet
      onClose={onClose}
      title="حظر الزبونة"
      description="لن تقبل النموذج العام طلباتها من هذا الرقم."
      submitLabel="حظر الزبونة"
      pending={pending}
      onSubmit={onSubmit}
    >
      <TextareaField
        control={form.control}
        name="reason"
        label="سبب الحظر"
        description="للإدارة فقط، لا يظهر للزبونة."
        rows={3}
      />
    </FormSheet>
  )
}
