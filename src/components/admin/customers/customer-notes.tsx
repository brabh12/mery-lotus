"use client"

import { useLayoutEffect, useState } from "react"

import { saveCustomerNotes } from "@/app/admin/customers/actions"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { TextareaField } from "@/components/admin/forms/fields"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { Section, SectionAction } from "@/components/admin/orders/detail/section"
import { customerNotesSchema } from "@/lib/schemas/customers"

// Private notes for the admin (never shown to the customer). Edited in a sheet, like the rest.
export function CustomerNotes({ customerId, notes }: { customerId: string; notes: string }) {
  const [editing, setEditing] = useState(false)
  useLayoutEffect(() => () => setEditing(false), [])

  return (
    <Section
      title="ملاحظات"
      action={<SectionAction label="تعديل" describe="ملاحظات الزبونة" onClick={() => setEditing(true)} />}
    >
      {notes ? (
        <p className="whitespace-pre-line text-pretty wrap-anywhere">{notes}</p>
      ) : (
        <p className="text-muted-foreground">لا ملاحظات بعد.</p>
      )}
      {editing ? (
        <NotesSheet customerId={customerId} notes={notes} onClose={() => setEditing(false)} />
      ) : null}
    </Section>
  )
}

function NotesSheet({ customerId, notes, onClose }: { customerId: string; notes: string; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(customerNotesSchema, {
    defaults: { id: customerId, notes },
    action: saveCustomerNotes,
    success: "حُفظت الملاحظات",
    onSuccess: onClose,
  })

  return (
    <FormSheet
      onClose={onClose}
      title="ملاحظات الزبونة"
      submitLabel="حفظ الملاحظات"
      pending={pending}
      onSubmit={onSubmit}
    >
      <TextareaField
        control={form.control}
        name="notes"
        label="ملاحظات"
        description="للإدارة فقط، لا تظهر للزبونة."
        optional
        rows={5}
      />
    </FormSheet>
  )
}
