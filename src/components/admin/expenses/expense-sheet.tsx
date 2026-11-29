"use client"

import { CircleAlert, ExternalLink, FileText, Paperclip, Trash2, Upload, X } from "lucide-react"
import { useId, useRef, useState } from "react"

import { createReceiptUpload, deleteExpense, saveExpense } from "@/app/admin/expenses/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { MoneyField, SelectField, TextareaField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { focusRing, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { ActionResult } from "@/lib/admin/result"
import { uploadReceipt } from "@/lib/admin/upload-receipt"
import type { ExpenseRecord } from "@/lib/expenses/queries"
import { shopToday } from "@/lib/format-date"
import { expenseSchema, MAX_RECEIPT_BYTES, RECEIPT_TYPES } from "@/lib/schemas/expenses"
import { uploadMimeType } from "@/lib/uploads"
import { cn } from "@/lib/utils"

export type CategoryOption = { id: string; name: string; active: boolean }
export type WorkshopOption = { id: string; title: string }

// Add or edit one expense. Mounted only while open (see FormSheet), so each opening starts from
// the stored values. A new receipt is uploaded when the form is saved.
export function ExpenseSheet({
  expense,
  categories,
  workshops,
  onClose,
}: {
  expense: ExpenseRecord | null
  categories: CategoryOption[]
  workshops: WorkshopOption[]
  onClose: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  // One id per opening: a repeated submit adds the expense once.
  const [newId] = useState(() => crypto.randomUUID())

  const { form, onSubmit, pending } = useSchemaForm(expenseSchema, {
    defaults: {
      id: expense?.id ?? newId,
      is_new: expense === null,
      expense_date: expense?.date ?? shopToday(),
      category_id: expense?.category_id ?? "",
      amount: expense ? String(expense.amount) : "",
      supplier: expense?.supplier ?? "",
      note: expense?.note ?? "",
      workshop_id: expense?.workshop_id ?? "",
      receipt_path: expense?.receipt_path ?? null,
    },
    action: async (values): Promise<ActionResult<{ id: string }>> => {
      let receipt_path = values.receipt_path
      if (file) {
        try {
          receipt_path = await uploadReceipt(file, (type) => createReceiptUpload({ type }))
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : "تعذّر رفع الوصل." }
        }
      }
      return saveExpense({ ...values, receipt_path })
    },
    success: expense ? "حُفظ المصروف" : "أُضيف المصروف",
    onSuccess: onClose,
  })

  // A category that was switched off stays selectable for the expenses already filed under it.
  const categoryOptions = categories
    .filter((category) => category.active || category.id === expense?.category_id)
    .map((category) => ({ value: category.id, label: category.name }))

  return (
    <FormSheet
      onClose={onClose}
      title={expense ? "تعديل المصروف" : "مصروف جديد"}
      submitLabel={expense ? "حفظ التعديلات" : "إضافة المصروف"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        expense ? (
          <ConfirmButton
            title="حذف هذا المصروف؟"
            description="يُحذف المصروف ووصله نهائياً."
            action={() => deleteExpense({ id: expense.id })}
            success="حُذف المصروف"
            onSuccess={onClose}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف المصروف
          </ConfirmButton>
        ) : null
      }
    >
      <SelectField
        control={form.control}
        name="category_id"
        label="الفئة"
        placeholder="اختاري الفئة"
        options={categoryOptions}
      />
      <TextField control={form.control} name="expense_date" label="التاريخ" type="date" dir="ltr" autoComplete="off" />
      <MoneyField control={form.control} name="amount" label="المبلغ" />
      <TextField control={form.control} name="supplier" label="المورّد" optional maxLength={120} autoComplete="off" />
      <TextareaField control={form.control} name="note" label="ملاحظة" optional rows={2} />
      <SelectField
        control={form.control}
        name="workshop_id"
        label="الورشة المرتبطة"
        optional
        options={[
          { value: "", label: "بلا ورشة" },
          ...workshops.map((workshop) => ({ value: workshop.id, label: workshop.title })),
        ]}
      />
      <ReceiptPicker
        expenseId={expense?.id ?? null}
        storedPath={form.watch("receipt_path")}
        file={file}
        onFile={setFile}
        onRemoveStored={() => form.setValue("receipt_path", null, { shouldDirty: true })}
      />
    </FormSheet>
  )
}

// The receipt control: a picked file, or the stored one with a link that opens it in a new tab.
function ReceiptPicker({
  expenseId,
  storedPath,
  file,
  onFile,
  onRemoveStored,
}: {
  expenseId: string | null
  storedPath: string | null
  file: File | null
  onFile: (file: File | null) => void
  onRemoveStored: () => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  function pick(next: File | undefined) {
    if (!next) return
    const type = uploadMimeType(next)
    if (!(RECEIPT_TYPES as readonly string[]).includes(type)) {
      setError("نوع الملف غير مدعوم. اختاري صورة JPG أو PNG أو ملف PDF.")
    } else if (next.size > MAX_RECEIPT_BYTES || next.size === 0) {
      setError("حجم الملف يتجاوز 10 ميغابايت. اختاري ملفاً أصغر.")
    } else {
      setError(null)
      onFile(next)
    }
  }

  const stored = storedPath && expenseId ? `/admin/expenses/receipt/${expenseId}` : null

  return (
    <div className="flex flex-col gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        وصل الدفع <span className="font-normal text-muted-foreground">(اختياري)</span>
      </p>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          pick(event.target.files?.[0])
          event.target.value = ""
        }}
      />
      {file || stored ? (
        <div className="flex items-center gap-3 rounded-lg border bg-card p-2">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted">
            <FileText aria-hidden className="size-6" strokeWidth={1.75} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
            {file ? (
              <bdi dir="ltr" className="block truncate">
                {file.name}
              </bdi>
            ) : (
              <span>وصل محفوظ</span>
            )}
            {!file && stored ? (
              <a
                href={stored}
                target="_blank"
                rel="noopener noreferrer"
                className={cn("inline-flex min-h-11 items-center gap-1.5 text-primary underline underline-offset-4", focusRing)}
              >
                <ExternalLink aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={1.75} />
                عرض الوصل
              </a>
            ) : null}
          </span>
          <button
            type="button"
            className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground outline-none hover:bg-accent", focusRing)}
            onClick={() => (file ? onFile(null) : onRemoveStored())}
          >
            <X aria-hidden className="size-5" strokeWidth={1.75} />
            <span className="sr-only">إزالة الوصل</span>
          </button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={`${outlineButton} w-full text-foreground`}
          aria-describedby={`${id}-label ${id}-help`}
          onClick={() => input.current?.click()}
        >
          <Upload aria-hidden />
          اختيار صورة أو ملف
        </Button>
      )}
      <p id={`${id}-help`} className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Paperclip aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
        صورة أو ملف PDF، حتى 10 ميغابايت.
      </p>
      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
          {error}
        </p>
      ) : null}
    </div>
  )
}
