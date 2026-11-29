"use client"

import { LoaderCircle, Send } from "lucide-react"

import { inviteAdmin } from "@/app/admin/settings/admins/actions"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { TextField } from "@/components/admin/forms/fields"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { inviteSchema } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

const sentMessage = ({ emailSent }: { emailSent: boolean }) =>
  emailSent ? "أُرسلت الدعوة إلى البريد" : "أُضيف الحساب إلى حسابات الإدارة"

export function InviteForm() {
  const { form, onSubmit, pending } = useSchemaForm(inviteSchema, {
    defaults: { email: "", display_name: "" },
    action: inviteAdmin,
    success: sentMessage,
    onSuccess: () => form.reset({ email: "", display_name: "" }),
  })
  return (
    <form noValidate onSubmit={onSubmit} className="rounded-2xl border bg-card p-4">
      <FieldGroup>
        <TextField
          control={form.control}
          name="email"
          label="البريد الإلكتروني"
          type="email"
          inputMode="email"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          description="يصل إلى هذا البريد رابط لاختيار كلمة المرور. يمكن لصاحب هذا الحساب رؤية كل بيانات المتجر وتعديلها."
        />
        <TextField control={form.control} name="display_name" label="الاسم" optional maxLength={80} autoComplete="off" />
        <SubmitButton pending={pending} pendingLabel="جارٍ الإرسال…" className="gap-2">
          <Send className="size-5 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
          إرسال الدعوة
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}

export function ResendInvite({ email }: { email: string }) {
  const { run, pending } = useAdminAction()
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      className={cn(outlineButton, "gap-2")}
      onClick={() =>
        run(() => inviteAdmin({ email, display_name: "" }), { success: "أُعيد إرسال الدعوة" })
      }
    >
      {pending ? (
        <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} aria-hidden />
      ) : (
        <Send className="size-5 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
      )}
      إعادة إرسال الدعوة
    </Button>
  )
}
