"use client"

// WhatsApp: pick a template, check the filled-in values, open the chat with the message typed.
import { ArrowRight, ChevronLeft, Copy, MessageCircle } from "lucide-react"
import { useLayoutEffect, useState } from "react"
import { toast } from "sonner"

import { TextInput } from "@/components/admin/forms/controls"
import { SheetFrame } from "@/components/order/sheet-frame"
import { outlineButton, primaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import {
  fillTemplate,
  TEMPLATE_VARIABLES,
  templateVariables,
  type TemplateValues,
} from "@/lib/orders/templates"
import type { MessageTemplate } from "@/lib/orders/types"
import { cn } from "@/lib/utils"
import { whatsappUrl } from "@/lib/whatsapp"

export function WhatsappButton({
  phone,
  templates,
  values,
}: {
  phone: string
  templates: MessageTemplate[]
  values: TemplateValues
}) {
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => () => setOpen(false), [])

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="h-12 flex-1 gap-2"
        onClick={() => setOpen(true)}
      >
        <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
        واتساب
      </Button>
      <SheetFrame open={open} onClose={() => setOpen(false)} title="رسالة واتساب">
        <TemplatePicker phone={phone} templates={templates} values={values} />
      </SheetFrame>
    </>
  )
}

// Mounted when the sheet opens, so it starts from the order's current figures.
function TemplatePicker({
  phone,
  templates,
  values,
}: {
  phone: string
  templates: MessageTemplate[]
  values: TemplateValues
}) {
  const [template, setTemplate] = useState<MessageTemplate | null>(null)
  const [filled, setFilled] = useState(values)
  const chatUrl = whatsappUrl(phone)

  if (!chatUrl) {
    return <p>رقم الهاتف المسجّل لا يصلح لواتساب. صحّحيه من «تعديل الزبونة».</p>
  }

  if (!template) {
    return (
      <div className="flex flex-col gap-4">
        {templates.length === 0 ? (
          <p className="text-muted-foreground">لا توجد قوالب رسائل مفعّلة.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {templates.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => setTemplate(entry)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-2 text-start hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{entry.name}</span>
                    <span className="line-clamp-1 text-sm text-muted-foreground">
                      {fillTemplate(entry.body, values)}
                    </span>
                  </span>
                  <ChevronLeft aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="outline" className={cn(outlineButton, "gap-2")}>
          <a href={chatUrl} target="_blank" rel="noopener noreferrer">
            فتح المحادثة دون رسالة
          </a>
        </Button>
      </div>
    )
  }

  const variables = templateVariables(template.body)
  const message = fillTemplate(template.body, filled)
  const missing = variables.filter((key) => !filled[key].trim())

  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      toast.success("نُسخت الرسالة")
    } catch {
      toast.error("تعذّر النسخ. حدّدي النص وانسخيه.")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className={cn(textButton, "-ms-2 self-start")}
        onClick={() => setTemplate(null)}
      >
        <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
        كل القوالب
      </button>
      <h3 className="font-semibold">{template.name}</h3>
      {variables.map((key) => (
        <TextInput
          key={key}
          id={`template-${key}`}
          label={TEMPLATE_VARIABLES[key]}
          value={filled[key]}
          maxLength={120}
          onChange={(value) => setFilled((current) => ({ ...current, [key]: value }))}
        />
      ))}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">نص الرسالة</p>
        <p className="rounded-xl bg-muted p-3.5 whitespace-pre-line wrap-anywhere select-text">
          {message}
        </p>
      </div>
      {missing.length > 0 && (
        <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
          أكملي قبل الإرسال: {missing.map((key) => TEMPLATE_VARIABLES[key]).join("، ")}.
        </p>
      )}
      <div className="flex gap-2">
        <Button asChild className={cn(primaryButton, "flex-1 gap-2")}>
          <a
            href={whatsappUrl(phone, message)!}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
            فتح واتساب
          </a>
        </Button>
        <Button type="button" variant="outline" className={cn(outlineButton, "gap-2")} onClick={copy}>
          <Copy aria-hidden className="size-5" strokeWidth={1.75} />
          نسخ
        </Button>
      </div>
    </div>
  )
}
