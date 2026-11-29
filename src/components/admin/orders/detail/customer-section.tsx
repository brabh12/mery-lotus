"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ChevronLeft, Phone } from "lucide-react"
import Link from "next/link"
import { useLayoutEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import * as z from "zod"

import { saveCustomer } from "@/app/admin/orders/actions"
import { CustomerFields } from "@/components/admin/orders/customer-fields"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Section, SectionAction } from "@/components/admin/orders/detail/section"
import { WhatsappButton } from "@/components/admin/orders/detail/template-sheet"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { SheetFrame } from "@/components/order/sheet-frame"
import { outlineButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { customerSchema, type CustomerInput } from "@/lib/orders/schemas"
import type { TemplateValues } from "@/lib/orders/templates"
import type { MessageTemplate } from "@/lib/orders/types"
import { cn } from "@/lib/utils"

export function CustomerSection({
  customerId,
  customer,
  templates,
  values,
}: {
  customerId: string | null
  customer: CustomerInput
  templates: MessageTemplate[]
  values: TemplateValues
}) {
  const [editing, setEditing] = useState(false)
  useLayoutEffect(() => () => setEditing(false), [])

  return (
    <Section
      title="الزبونة"
      action={<SectionAction label="تعديل" describe="بيانات الزبونة" onClick={() => setEditing(true)} />}
    >
      <p className="text-lg font-semibold wrap-anywhere">{customer.name}</p>
      <p className="tabular-nums">
        <bdi dir="ltr">{customer.phone}</bdi>
      </p>
      {customer.instagram && (
        <a
          href={`https://instagram.com/${encodeURIComponent(customer.instagram)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(textButton, "-ms-2")}
        >
          <bdi dir="ltr">@{customer.instagram}</bdi>
          <span className="sr-only">على إنستغرام</span>
        </a>
      )}
      {customerId && (
        <Link href={`/admin/customers/${customerId}`} className={cn(textButton, "-ms-2 mt-1")}>
          صفحة الزبونة
          <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
        </Link>
      )}
      <div className="mt-3 flex gap-2">
        <Button asChild variant="outline" className={cn(outlineButton, "flex-1 gap-2")}>
          <a href={`tel:${customer.phone}`}>
            <Phone aria-hidden className="size-5" strokeWidth={1.75} />
            اتصال
          </a>
        </Button>
        <WhatsappButton phone={customer.phone} templates={templates} values={values} />
      </div>

      <SheetFrame open={editing} onClose={() => setEditing(false)} title="تعديل الزبونة">
        <CustomerForm customer={customer} onDone={() => setEditing(false)} />
      </SheetFrame>
    </Section>
  )
}

const formSchema = z.object({ customer: customerSchema })

function CustomerForm({ customer, onDone }: { customer: CustomerInput; onDone: () => void }) {
  const { pending, mutate } = useMutation()
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { customer },
  })
  const errors = form.formState.errors.customer

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async (data) => {
        const saved = await mutate(
          (guarded) => saveCustomer({ ...guarded, customer: data.customer }),
          "حُفظت بيانات الزبونة"
        )
        if (saved) onDone()
      })}
    >
      <Controller
        control={form.control}
        name="customer"
        render={({ field }) => (
          <CustomerFields
            idPrefix="edit-customer"
            value={field.value}
            onChange={field.onChange}
            errors={{
              name: errors?.name?.message,
              phone: errors?.phone?.message,
              instagram: errors?.instagram?.message,
            }}
          />
        )}
      />
      <SubmitButton pending={pending} className="w-full">حفظ التعديلات</SubmitButton>
    </form>
  )
}
