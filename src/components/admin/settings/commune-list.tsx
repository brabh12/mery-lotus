"use client"

import { Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

import {
  addCommunes,
  deleteCommune,
  saveCommune,
  setCommuneActive,
} from "@/app/admin/settings/locations/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { TextareaField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { SearchInput } from "@/components/admin/search-input"
import { focusRing, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countCommunes } from "@/lib/admin/count"
import { searchKey } from "@/lib/order/text"
import { addCommunesSchema, communeSchema } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

export type CommuneRow = { id: number; name: string; latin: string | null; active: boolean }

export function CommuneList({ wilayaCode, communes }: { wilayaCode: number; communes: CommuneRow[] }) {
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<CommuneRow | null>(null)
  const needle = searchKey(query)
  const shown = communes.filter(
    (commune) => !needle || searchKey(`${commune.name} ${commune.latin ?? ""}`).includes(needle)
  )

  return (
    <section aria-labelledby="communes-title">
      <h2 id="communes-title" className="mb-1 text-lg font-semibold">البلديات</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {communes.length === 0
          ? "القائمة فارغة، فلا يُطلب من الزبونة اختيار بلدية."
          : countCommunes(communes.length)}
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setAdding(true)}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          إضافة بلديات
        </Button>
        {communes.length > 8 ? (
          <SearchInput aria-label="بحث عن بلدية" placeholder="بحث عن بلدية" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-52 flex-1" />
        ) : null}
      </div>

      {communes.length > 0 && shown.length === 0 ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">لا توجد بلدية مطابقة.</p>
      ) : null}
      {shown.length > 0 ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {shown.map((commune) => (
            <li key={commune.id} className="flex min-h-14 items-center gap-2 py-1 pe-3 ps-4">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn("wrap-anywhere", !commune.active && "text-muted-foreground")}>{commune.name}</span>
                {commune.active ? null : <span className="text-sm text-muted-foreground">متوقفة</span>}
              </span>
              <ActiveToggle
                checked={commune.active}
                label={`إظهار بلدية ${commune.name}`}
                action={(active) => setCommuneActive({ id: commune.id, active })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn("size-11", focusRing)}
                aria-label={`تعديل بلدية ${commune.name}`}
                onClick={() => setEditing(commune)}
              >
                <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {adding ? <AddSheet wilayaCode={wilayaCode} onClose={() => setAdding(false)} /> : null}
      {editing ? <EditSheet commune={editing} onClose={() => setEditing(null)} /> : null}
    </section>
  )
}

function AddSheet({ wilayaCode, onClose }: { wilayaCode: number; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(addCommunesSchema, {
    defaults: { wilaya_code: wilayaCode, names: "" },
    action: addCommunes,
    success: ({ added, skipped }) => {
      if (added === 0) return "هذه البلديات موجودة من قبل"
      const done = `أُضيفت ${countCommunes(added)}`
      return skipped ? `${done}، وتُركت الموجودة من قبل` : done
    },
    onSuccess: onClose,
  })
  return (
    <FormSheet onClose={onClose} title="إضافة بلديات" submitLabel="إضافة" pending={pending} onSubmit={onSubmit}>
      <TextareaField
        control={form.control}
        name="names"
        label="أسماء البلديات"
        rows={6}
        description="اسم واحد في كل سطر."
      />
    </FormSheet>
  )
}

function EditSheet({ commune, onClose }: { commune: CommuneRow; onClose: () => void }) {
  const { form, onSubmit, pending } = useSchemaForm(communeSchema, {
    defaults: { id: commune.id, name_ar: commune.name, name_latin: commune.latin ?? "" },
    action: saveCommune,
    success: "حُفظت البلدية",
    onSuccess: onClose,
  })
  return (
    <FormSheet
      onClose={onClose}
      title="تعديل البلدية"
      submitLabel="حفظ التعديلات"
      pending={pending}
      onSubmit={onSubmit}
      danger={
        <ConfirmButton
          title={`حذف بلدية ${commune.name}؟`}
          description="البلدية المذكورة في طلبيات لا تُحذف، ويمكنكِ إيقافها."
          action={() => deleteCommune({ id: commune.id })}
          success="حُذفت البلدية"
          onSuccess={onClose}
          className={dangerTrigger}
        >
          <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
          حذف البلدية
        </ConfirmButton>
      }
    >
      <TextField control={form.control} name="name_ar" label="الاسم بالعربية" maxLength={80} autoComplete="off" />
      <TextField control={form.control} name="name_latin" label="الاسم بالحروف اللاتينية" optional dir="ltr" maxLength={80} autoComplete="off" />
    </FormSheet>
  )
}
