"use client"

import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

import {
  deleteExpenseCategory,
  reorderExpenseCategories,
  saveExpenseCategory,
  setExpenseCategoryActive,
} from "@/app/admin/expenses/actions"
import { StateBadge } from "@/components/admin/badge"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { MoveButtons, ReorderModeButton, useReorder } from "@/components/admin/forms/sortable"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { focusRing, outlineButton, primaryButton } from "@/components/order/ui"
import { SheetFrame } from "@/components/order/sheet-frame"
import { Button } from "@/components/ui/button"
import { countExpenses } from "@/lib/admin/count"
import { expenseCategorySchema } from "@/lib/schemas/expenses"
import { cn } from "@/lib/utils"

export type ExpenseCategoryRow = { id: string; name: string; active: boolean; expenses: number }

// Add, rename, switch off, reorder and delete expense categories. Opened from the expenses page.
export function ExpenseCategoriesSheet({
  categories,
  onClose,
}: {
  categories: ExpenseCategoryRow[]
  onClose: () => void
}) {
  const { ordered, move, announcement } = useReorder(categories, (ids) =>
    reorderExpenseCategories({ ids })
  )
  const [reordering, setReordering] = useState(false)
  // null: closed. "new": adding. Otherwise the category being edited.
  const [editing, setEditing] = useState<ExpenseCategoryRow | "new" | null>(null)

  return (
    <SheetFrame open onClose={onClose} title="فئات المصاريف">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setEditing("new")}>
            <Plus className="size-5" strokeWidth={1.75} aria-hidden />
            فئة جديدة
          </Button>
          {ordered.length > 1 ? <ReorderModeButton active={reordering} onChange={setReordering} /> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          الفئة الموقوفة لا تظهر في المصاريف الجديدة، وتبقى في المصاريف السابقة.
        </p>
        <p role="status" className="sr-only">{announcement}</p>
        <ul className="divide-y rounded-2xl border bg-card">
          {ordered.map((category, index) => (
            <li key={category.id} className="flex min-h-16 items-center gap-2 py-2 pe-3 ps-4">
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <span className="font-medium wrap-anywhere">{category.name}</span>
                <span className="text-sm text-muted-foreground">{countExpenses(category.expenses)}</span>
                {category.active ? null : <StateBadge icon={EyeOff}>موقوفة</StateBadge>}
              </div>
              {reordering ? (
                <MoveButtons
                  name={category.name}
                  index={index}
                  count={ordered.length}
                  onMove={(step) => move(index, step, category.name)}
                />
              ) : (
                <>
                  <ActiveToggle
                    checked={category.active}
                    label={`إظهار فئة ${category.name} في المصاريف الجديدة`}
                    action={(active) => setExpenseCategoryActive({ id: category.id, active })}
                    success={(active) => (active ? "أصبحت الفئة ظاهرة" : "أُوقفت الفئة")}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn("size-11", focusRing)}
                    aria-label={`تعديل فئة ${category.name}`}
                    onClick={() => setEditing(category)}
                  >
                    <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" className={cn(outlineButton, "self-start")} onClick={onClose}>
          تم
        </Button>
      </div>
      {editing ? (
        <CategoryForm category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      ) : null}
    </SheetFrame>
  )
}

// Mounted only while open, so each opening starts from the stored values.
function CategoryForm({ category, onClose }: { category: ExpenseCategoryRow | null; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(expenseCategorySchema, {
    defaults: { id: category?.id ?? null, name: category?.name ?? "" },
    action: saveExpenseCategory,
    success: category ? "حُفظت الفئة" : "أُضيفت الفئة",
    onSuccess: onClose,
  })

  return (
    <FormSheet
      onClose={onClose}
      title={category ? "تعديل الفئة" : "فئة جديدة"}
      submitLabel={category ? "حفظ التعديلات" : "إضافة الفئة"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        category ? (
          category.expenses > 0 ? (
            <p className="text-sm text-muted-foreground">
              لا تُحذف فئة فيها مصاريف. أوقفيها بدلاً من حذفها.
            </p>
          ) : (
            <ConfirmButton
              title={`حذف فئة «${category.name}»؟`}
              description="لا تُحذف إلا فئة بلا مصاريف."
              action={() => deleteExpenseCategory({ id: category.id })}
              success="حُذفت الفئة"
              onSuccess={onClose}
              className={dangerTrigger}
            >
              <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
              حذف الفئة
            </ConfirmButton>
          )
        ) : null
      }
    >
      <TextField control={form.control} name="name" label="اسم الفئة" maxLength={80} autoComplete="off" />
    </FormSheet>
  )
}
