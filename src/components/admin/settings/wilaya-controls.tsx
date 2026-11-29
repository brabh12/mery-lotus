"use client"

import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useLayoutEffect, useState } from "react"

import { deleteWilaya, saveWilaya, setWilayaActive } from "@/app/admin/settings/locations/actions"
import { EmptyState } from "@/components/admin/empty-state"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { NumberField, TextField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { ActiveToggle } from "@/components/admin/forms/toggle"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { SearchInput } from "@/components/admin/search-input"
import { outlineButton, primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { countCommunes } from "@/lib/admin/count"
import { searchKey } from "@/lib/order/text"
import { wilayaSchema, type WilayaValues } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

export type WilayaRow = {
  code: number
  name: string
  latin: string | null
  active: boolean
  communes: number
}

const codeLabel = (code: number) => String(code).padStart(2, "0")

export function WilayaList({ wilayas }: { wilayas: WilayaRow[] }) {
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState(false)
  const router = useRouter()
  const needle = searchKey(query)
  const shown = wilayas.filter(
    (wilaya) =>
      !needle ||
      searchKey(`${wilaya.name} ${wilaya.latin ?? ""}`).includes(needle) ||
      String(wilaya.code) === needle
  )

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setAdding(true)}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      إضافة ولاية
    </Button>
  )

  return (
    <>
      {wilayas.length === 0 ? (
        <EmptyState title="لا توجد ولايات بعد" description="تختار الزبونة ولايتها من هذه القائمة." action={addButton} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <SearchInput aria-label="بحث عن ولاية" placeholder="بحث عن ولاية" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-52 flex-1" />
            {addButton}
          </div>
          {shown.length === 0 ? (
            <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">لا توجد ولاية مطابقة.</p>
          ) : (
            <ul className="divide-y rounded-2xl border bg-card">
              {shown.map((wilaya) => (
                <li key={wilaya.code} className="flex items-center gap-2 pe-3">
                  <Link
                    href={`/admin/settings/locations/${wilaya.code}`}
                    className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-2 transition-colors hover:bg-accent focus-visible:-outline-offset-2 active:bg-accent"
                  >
                    <bdi dir="ltr" className="w-6 shrink-0 tabular-nums text-muted-foreground">{codeLabel(wilaya.code)}</bdi>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{wilaya.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {countCommunes(wilaya.communes)}
                        {wilaya.active ? null : "، متوقفة"}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
                  </Link>
                  <ActiveToggle
                    checked={wilaya.active}
                    label={`التوصيل إلى ولاية ${wilaya.name}`}
                    action={(active) => setWilayaActive({ code: wilaya.code, active })}
                    success={(active) => (active ? `ولاية ${wilaya.name} متاحة للزبونات` : `أُوقفت ولاية ${wilaya.name}`)}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {adding ? (
        <WilayaSheet
          defaults={{ isNew: true, code: "", name_ar: "", name_latin: "" }}
          onClose={() => setAdding(false)}
          onSaved={(code) => router.push(`/admin/settings/locations/${code}`)}
        />
      ) : null}
    </>
  )
}

export function EditWilaya({ defaults }: { defaults: WilayaValues }) {
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => () => setOpen(false), [])
  return (
    <>
      <Button type="button" variant="outline" className={cn(outlineButton, "gap-2")} onClick={() => setOpen(true)}>
        <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
        تعديل الولاية
      </Button>
      {open ? <WilayaSheet defaults={defaults} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function WilayaSheet({
  defaults,
  onClose,
  onSaved,
}: {
  defaults: WilayaValues
  onClose: () => void
  onSaved?: (code: number) => void
}) {
  const router = useRouter()
  const { isNew } = defaults
  const code = Number(defaults.code)
  const { form, onSubmit, pending } = useSchemaForm(wilayaSchema, {
    defaults,
    action: async (values) => {
      const result = await saveWilaya(values)
      return result.ok ? { ok: true as const, data: values.code } : result
    },
    success: isNew ? "أُضيفت الولاية" : "حُفظت الولاية",
    onSuccess: (saved) => {
      onClose()
      onSaved?.(wilayaSchema.shape.code.parse(saved))
    },
  })

  return (
    <FormSheet
      onClose={onClose}
      title={isNew ? "ولاية جديدة" : "تعديل الولاية"}
      submitLabel={isNew ? "إضافة الولاية" : "حفظ التعديلات"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        isNew ? null : (
          <ConfirmButton
            title={`حذف ولاية ${defaults.name_ar}؟`}
            description="تُحذف معها أسعار توصيلها. لا تُحذف ولاية فيها بلديات أو مذكورة في طلبيات."
            action={() => deleteWilaya({ code })}
            success="حُذفت الولاية"
            onSuccess={() => router.replace("/admin/settings/locations")}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف الولاية
          </ConfirmButton>
        )
      }
    >
      {isNew ? <NumberField control={form.control} name="code" label="رقم الولاية الرسمي" /> : null}
      <TextField control={form.control} name="name_ar" label="الاسم بالعربية" maxLength={80} autoComplete="off" />
      <TextField control={form.control} name="name_latin" label="الاسم بالحروف اللاتينية" optional dir="ltr" maxLength={80} autoComplete="off" />
    </FormSheet>
  )
}
