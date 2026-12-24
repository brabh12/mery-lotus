"use client"

import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

import {
  deleteCategory,
  reorderCategories,
  saveCategory,
  setCategoryActive,
} from "@/app/admin/products/actions"
import { StateBadge } from "@/components/admin/badge"
import { EmptyState } from "@/components/admin/empty-state"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { TextareaField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { MoveButtons, ReorderModeButton, useReorder } from "@/components/admin/forms/sortable"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { focusRing, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countProducts } from "@/lib/admin/count"
import { categorySchema } from "@/lib/schemas/catalog"
import { cn } from "@/lib/utils"

export type CategoryRow = {
  id: string
  name: string
  description: string | null
  active: boolean
  products: number
  inStore: boolean // the store lists a category only when it has a visible product
}

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const { ordered, move, announcement } = useReorder(categories, (ids) => reorderCategories({ ids }))
  const [reordering, setReordering] = useState(false)
  // null: closed. "new": adding. Otherwise the category being edited.
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null)

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setEditing("new")}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      إضافة فئة
    </Button>
  )

  return (
    <>
      {ordered.length === 0 ? (
        <EmptyState title="لا توجد فئات بعد" description="الفئات تجمع منتجاتكِ في المتجر." action={addButton} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {addButton}
            {ordered.length > 1 ? <ReorderModeButton active={reordering} onChange={setReordering} /> : null}
          </div>
          <p role="status" className="sr-only">{announcement}</p>
          <ul className="divide-y rounded-2xl border bg-card">
            {ordered.map((category, index) => (
              <li key={category.id} className="flex min-h-16 items-center gap-2 py-2 pe-3 ps-4">
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="font-medium wrap-anywhere">{category.name}</span>
                  <span className="text-sm text-muted-foreground">{countProducts(category.products)}</span>
                  {category.active ? null : <StateBadge icon={EyeOff}>متوقفة</StateBadge>}
                  {category.active && !category.inStore ? (
                    <span className="text-sm text-muted-foreground">
                      {category.products === 0
                        ? "تظهر في المتجر بعد إضافة منتج إليها."
                        : "لا تظهر في المتجر لأن كل منتجاتها متوقفة."}
                    </span>
                  ) : null}
                </div>
                {reordering ? (
                  <MoveButtons name={category.name} index={index} count={ordered.length} onMove={(step) => move(index, step, category.name)} />
                ) : (
                  <>
                    <ActiveToggle
                      checked={category.active}
                      label={`إظهار فئة ${category.name} في المتجر`}
                      action={(active) => setCategoryActive({ id: category.id, active })}
                      success={(active) => (active ? "أصبحت الفئة ظاهرة" : "أُخفيت الفئة ومنتجاتها")}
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
        </>
      )}
      {editing ? (
        <CategorySheet category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      ) : null}
    </>
  )
}

// Mounted only while open, so each opening starts from the stored values.
function CategorySheet({ category, onClose }: { category: CategoryRow | null; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(categorySchema, {
    defaults: {
      id: category?.id ?? null,
      name: category?.name ?? "",
      description: category?.description ?? "",
    },
    action: saveCategory,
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
          <ConfirmButton
            title={`حذف فئة «${category.name}»؟`}
            description="لا تُحذف إلا فئة بلا منتجات ولا طلبيات سابقة."
            action={() => deleteCategory({ id: category.id })}
            success="حُذفت الفئة"
            onSuccess={onClose}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف الفئة
          </ConfirmButton>
        ) : null
      }
    >
      <TextField control={form.control} name="name" label="اسم الفئة" maxLength={80} autoComplete="off" />
      <TextareaField control={form.control} name="description" label="الوصف" optional rows={2} />
    </FormSheet>
  )
}
