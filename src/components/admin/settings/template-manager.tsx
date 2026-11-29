"use client"

import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react"
import { useRef, useState } from "react"
import { useWatch } from "react-hook-form"

import {
  deleteTemplate,
  reorderTemplates,
  saveTemplate,
  setTemplateActive,
} from "@/app/admin/settings/templates/actions"
import { StateBadge } from "@/components/admin/badge"
import { EmptyState } from "@/components/admin/empty-state"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { SwitchField, TextareaField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { MoveButtons, ReorderModeButton, useReorder } from "@/components/admin/forms/sortable"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { focusRing, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { previewMessage } from "@/lib/admin/message-preview"
import { TEMPLATE_VARIABLES } from "@/lib/orders/templates"
import { templateSchema } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

export type TemplateRow = { id: string; name: string; body: string; active: boolean; builtIn: boolean }

export function TemplateManager({ templates }: { templates: TemplateRow[] }) {
  const { ordered, move, announcement } = useReorder(templates, (ids) => reorderTemplates({ ids }))
  const [reordering, setReordering] = useState(false)
  const [editing, setEditing] = useState<TemplateRow | "new" | null>(null)

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setEditing("new")}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      إضافة قالب
    </Button>
  )

  return (
    <>
      {ordered.length === 0 ? (
        <EmptyState title="لا توجد قوالب بعد" description="القالب رسالة جاهزة ترسلينها من الطلبية عبر واتساب." action={addButton} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {addButton}
            {ordered.length > 1 ? <ReorderModeButton active={reordering} onChange={setReordering} /> : null}
          </div>
          <p role="status" className="sr-only">{announcement}</p>
          <ul className="divide-y rounded-2xl border bg-card">
            {ordered.map((template, index) => (
              <li key={template.id} className="flex items-start gap-2 py-3 pe-3 ps-4">
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <h2 className="font-medium wrap-anywhere">{template.name}</h2>
                  <p className="line-clamp-2 text-sm text-muted-foreground wrap-anywhere">{template.body}</p>
                  {template.active ? null : <StateBadge icon={EyeOff}>متوقف</StateBadge>}
                </div>
                {reordering ? (
                  <MoveButtons name={template.name} index={index} count={ordered.length} onMove={(step) => move(index, step, template.name)} />
                ) : (
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn("size-11", focusRing)}
                      aria-label={`تعديل قالب ${template.name}`}
                      onClick={() => setEditing(template)}
                    >
                      <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
                    </Button>
                    <ActiveToggle
                      checked={template.active}
                      label={`استعمال قالب ${template.name}`}
                      action={(active) => setTemplateActive({ id: template.id, active })}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {editing ? (
        <TemplateSheet template={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      ) : null}
    </>
  )
}

function TemplateSheet({ template, onClose }: { template: TemplateRow | null; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(templateSchema, {
    defaults: {
      id: template?.id ?? null,
      name: template?.name ?? "",
      body: template?.body ?? "",
      is_active: template?.active ?? true,
    },
    action: saveTemplate,
    success: template ? "حُفظ القالب" : "أُضيف القالب",
    onSuccess: onClose,
  })
  const body = useWatch({ control: form.control, name: "body" })
  const textarea = useRef<HTMLTextAreaElement | null>(null)

  // Puts the variable where the cursor is, then returns the cursor after it.
  function insert(token: string) {
    const node = textarea.current
    const text = form.getValues("body")
    const start = node?.selectionStart ?? text.length
    const end = node?.selectionEnd ?? text.length
    form.setValue("body", text.slice(0, start) + token + text.slice(end), {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    })
    requestAnimationFrame(() => {
      node?.focus()
      node?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  return (
    <FormSheet
      onClose={onClose}
      title={template ? "تعديل القالب" : "قالب جديد"}
      submitLabel={template ? "حفظ التعديلات" : "إضافة القالب"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        template && !template.builtIn ? (
          <ConfirmButton
            title={`حذف قالب «${template.name}»؟`}
            description="لا يمكن استرجاعه بعد الحذف."
            action={() => deleteTemplate({ id: template.id })}
            success="حُذف القالب"
            onSuccess={onClose}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف القالب
          </ConfirmButton>
        ) : null
      }
    >
      <TextField control={form.control} name="name" label="اسم القالب" maxLength={80} autoComplete="off" />
      <TextareaField control={form.control} name="body" label="نص الرسالة" rows={5} textareaRef={(node) => (textarea.current = node)} />
      <div>
        <p id="variables-title" className="mb-2 text-sm text-muted-foreground">
          إدراج معلومة من الطلبية في موضع المؤشر:
        </p>
        <div role="group" aria-labelledby="variables-title" className="flex flex-wrap gap-2">
          {Object.entries(TEMPLATE_VARIABLES).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={cn("min-h-11 rounded-full border border-input bg-card px-4 text-sm transition-colors hover:bg-accent active:bg-accent", focusRing)}
              onClick={() => insert(`{${key}}`)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <figure className="rounded-lg bg-secondary p-3 text-secondary-foreground">
        <figcaption className="mb-1 text-sm font-medium">معاينة بقيم تجريبية</figcaption>
        <p className="whitespace-pre-wrap wrap-anywhere">{previewMessage(body) || "اكتبي نص الرسالة لتظهر المعاينة."}</p>
      </figure>
      <SwitchField control={form.control} name="is_active" label="متاح عند إرسال الرسائل" />
    </FormSheet>
  )
}
