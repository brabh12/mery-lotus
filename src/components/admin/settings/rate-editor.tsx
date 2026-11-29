"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Tags } from "lucide-react"
import { useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import * as z from "zod"

import { saveRates } from "@/app/admin/settings/delivery/actions"
import { StateBadge } from "@/components/admin/badge"
import { SAVE_BAR_SPACE, SaveBar, SubmitButton } from "@/components/admin/forms/buttons"
import { MoneyField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useUnsavedWarning } from "@/components/admin/forms/use-unsaved-warning"
import { SearchInput } from "@/components/admin/search-input"
import { control, outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { countChanges, countWilayas } from "@/lib/admin/count"
import { searchKey } from "@/lib/order/text"
import { FIELD_MESSAGES, MAX_AMOUNT, parseAmount } from "@/lib/schemas/fields"
import { feeProblem, type RateRow } from "@/lib/schemas/settings"
import { cn } from "@/lib/utils"

type Wilaya = { code: number; name: string; active: boolean }
type Rate = Omit<RateRow, "wilaya_code">
type Kind = "home" | "office"

const KINDS: { kind: Kind; label: string }[] = [
  { kind: "home", label: "إلى المنزل" },
  { kind: "office", label: "إلى المكتب" },
]
const NOT_OFFERED: Rate = { home_fee: "", office_fee: "", home_enabled: false, office_enabled: false }

const sameRate = (a: Rate, b: Rate) =>
  KINDS.every(
    ({ kind }) =>
      a[`${kind}_enabled`] === b[`${kind}_enabled`] &&
      parseAmount(a[`${kind}_fee`]) === parseAmount(b[`${kind}_fee`])
  )

// Fees of one company, edited in place. Changes stay on screen until saved together.
export function RateEditor({
  companyId,
  wilayas,
  rates,
}: {
  companyId: string
  wilayas: Wilaya[]
  rates: Record<number, Rate>
}) {
  // Only rows the admin touched; everything else shows what is stored.
  const [edits, setEdits] = useState<Record<number, Rate>>({})
  const [query, setQuery] = useState("")
  const [checked, setChecked] = useState(false) // show problems after a refused save
  const [bulkOpen, setBulkOpen] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const { run, pending } = useAdminAction()

  const stored = (code: number) => rates[code] ?? NOT_OFFERED
  const current = (code: number) => edits[code] ?? stored(code)
  const changed = wilayas.filter(({ code }) => edits[code] && !sameRate(edits[code], stored(code)))
  useUnsavedWarning(changed.length > 0)

  const needle = searchKey(query)
  const shown = wilayas.filter(
    (wilaya) => !needle || searchKey(wilaya.name).includes(needle) || String(wilaya.code) === needle
  )
  const free = wilayas.filter(({ code }) =>
    KINDS.some(({ kind }) => current(code)[`${kind}_enabled`] && parseAmount(current(code)[`${kind}_fee`]) === 0)
  ).length

  const update = (code: number, change: Partial<Rate>) =>
    setEdits((all) => ({ ...all, [code]: { ...(all[code] ?? stored(code)), ...change } }))

  function save() {
    const invalid = changed.find(({ code }) =>
      KINDS.some(({ kind }) => feeProblem(current(code)[`${kind}_fee`], current(code)[`${kind}_enabled`]))
    )
    if (invalid) {
      setChecked(true)
      setQuery("") // the row may be filtered out
      toast.error(`راجعي أسعار ولاية ${invalid.name}.`)
      requestAnimationFrame(() =>
        list.current?.querySelector<HTMLInputElement>(`[data-wilaya="${invalid.code}"] [aria-invalid="true"]`)?.focus()
      )
      return
    }
    const sent = changed.map(({ code }) => ({ wilaya_code: code, ...current(code) }))
    run(() => saveRates({ companyId, rates: sent }), {
      success: "حُفظت الأسعار",
      onSuccess: () => {
        setChecked(false)
        setEdits((all) => {
          const rest = { ...all }
          // Keep a row that was changed again while saving.
          for (const row of sent) if (rest[row.wilaya_code] && sameRate(rest[row.wilaya_code], row)) delete rest[row.wilaya_code]
          return rest
        })
      },
    })
  }

  function applyToShown(fees: Partial<Record<Kind, string>>) {
    setEdits((all) => {
      const next = { ...all }
      for (const { code } of shown) {
        const rate = { ...(next[code] ?? stored(code)) }
        for (const { kind } of KINDS) {
          const fee = fees[kind]
          if (fee) {
            rate[`${kind}_fee`] = fee
            rate[`${kind}_enabled`] = true
          }
        }
        next[code] = rate
      }
      return next
    })
    toast(`طُبّق السعر على ${countWilayas(shown.length)}. لا يُعتمد قبل الحفظ.`)
  }

  return (
    <section aria-labelledby="rates-title" className={SAVE_BAR_SPACE}>
      <h2 id="rates-title" className="text-lg font-semibold">أسعار التوصيل</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        ألغي تحديد الخانة إن كانت الشركة لا توصّل بهذه الطريقة. الولاية بلا أي طريقة لا تظهر للزبونة.
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        <SearchInput aria-label="بحث عن ولاية" placeholder="بحث عن ولاية" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-52 flex-1" />
        <Button type="button" variant="outline" className={cn(outlineButton, "gap-2")} disabled={shown.length === 0} onClick={() => setBulkOpen(true)}>
          <Tags className="size-5" strokeWidth={1.75} aria-hidden />
          سعر موحّد
        </Button>
      </div>

      {free > 0 ? (
        <p className="mb-3 flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
          <CircleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
          <span>
            {countWilayas(free)} بسعر <bdi dir="ltr">0</bdi> دج: يظهر التوصيل للزبونة مجانياً.
          </span>
        </p>
      ) : null}

      {shown.length === 0 ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">لا توجد ولاية مطابقة.</p>
      ) : (
        <ul ref={list} className="divide-y rounded-2xl border bg-card">
          {shown.map((wilaya) => {
            const rate = current(wilaya.code)
            const isChanged = changed.some((item) => item.code === wilaya.code)
            return (
              <li key={wilaya.code} data-wilaya={wilaya.code} className="p-4">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 font-medium">
                    <bdi dir="ltr" className="tabular-nums text-muted-foreground">{String(wilaya.code).padStart(2, "0")}</bdi>{" "}
                    <span>{wilaya.name}</span>
                  </h3>
                  {wilaya.active ? null : <StateBadge icon={CircleAlert}>ولاية متوقفة</StateBadge>}
                  {isChanged ? <span className="ms-auto text-sm font-medium text-primary">غير محفوظ</span> : null}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {KINDS.map(({ kind, label }) => {
                    const enabled = rate[`${kind}_enabled`]
                    const id = `fee-${wilaya.code}-${kind}`
                    const problem = checked ? feeProblem(rate[`${kind}_fee`], enabled) : null
                    return (
                      <div key={kind} className="min-w-0">
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            className="size-5"
                            checked={enabled}
                            aria-label={`التوصيل ${label}، ${wilaya.name}`}
                            onCheckedChange={(next) => update(wilaya.code, { [`${kind}_enabled`]: next === true })}
                          />
                          {label}
                        </label>
                        <div className="flex items-center gap-2">
                          <Input
                            id={id}
                            inputMode="numeric"
                            dir="ltr"
                            autoComplete="off"
                            aria-label={`سعر التوصيل ${label}، ${wilaya.name}`}
                            aria-invalid={!!problem}
                            aria-describedby={problem ? `${id}-error` : undefined}
                            disabled={!enabled}
                            value={rate[`${kind}_fee`]}
                            onChange={(event) => update(wilaya.code, { [`${kind}_fee`]: event.target.value })}
                            className={cn(control, "min-w-0 flex-1 text-end tabular-nums")}
                          />
                          <span className="text-sm text-muted-foreground">دج</span>
                        </div>
                        {problem ? <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive">{problem}</p> : null}
                      </div>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {changed.length > 0 ? (
        <SaveBar>
          <SubmitButton type="button" pending={pending} className="flex-1" onClick={save}>
            حفظ الأسعار ({countChanges(changed.length)})
          </SubmitButton>
          <Button
            type="button"
            variant="outline"
            className={outlineButton}
            disabled={pending}
            onClick={() => {
              const discarded = edits
              setEdits({})
              setChecked(false)
              toast("أُلغيت التعديلات", { action: { label: "استرجاع", onClick: () => setEdits(discarded) } })
            }}
          >
            تجاهل
          </Button>
        </SaveBar>
      ) : null}

      {bulkOpen ? (
        <BulkSheet
          count={shown.length}
          filtered={shown.length < wilayas.length}
          onApply={applyToShown}
          onClose={() => setBulkOpen(false)}
        />
      ) : null}
    </section>
  )
}

const bulkFee = z.string().refine((value) => {
  if (!value.trim()) return true
  const number = parseAmount(value)
  return number !== null && number <= MAX_AMOUNT
}, FIELD_MESSAGES.amount)

const bulkSchema = z
  .object({ home: bulkFee, office: bulkFee })
  .refine((fees) => fees.home.trim() || fees.office.trim(), { path: ["home"], message: "اكتبي سعراً واحداً على الأقل." })

// Fills many rows at once. Nothing is sent: the admin still reviews and saves.
function BulkSheet({
  count,
  filtered,
  onApply,
  onClose,
}: {
  count: number
  filtered: boolean
  onApply: (fees: Partial<Record<Kind, string>>) => void
  onClose: () => void
}) {
  const form = useForm({ resolver: zodResolver(bulkSchema), defaultValues: { home: "", office: "" } })

  return (
    <FormSheet
      onClose={onClose}
      title="سعر موحّد"
      description={
        filtered
          ? `يُطبَّق على الولايات الظاهرة في البحث فقط: ${countWilayas(count)}.`
          : `يُطبَّق على كل الولايات: ${countWilayas(count)}.`
      }
      submitLabel="تطبيق"
      pending={false}
      onSubmit={form.handleSubmit((values) => {
        onApply({ home: values.home.trim(), office: values.office.trim() })
        onClose()
      })}
    >
      <MoneyField control={form.control} name="home" label="السعر إلى المنزل" optional />
      <MoneyField control={form.control} name="office" label="السعر إلى المكتب" optional />
      <p className="text-sm text-muted-foreground">اتركي الخانة فارغة للإبقاء على أسعارها الحالية.</p>
    </FormSheet>
  )
}
