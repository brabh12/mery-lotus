"use client"

// A manual order (direct message, phone call, expo). Same items editor as the order page, with
// prices the admin may change. Whatever is left empty is computed by the database.
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Plus } from "lucide-react"
import { unstable_rethrow, useRouter } from "next/navigation"
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react"
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form"
import { toast } from "sonner"
import type * as z from "zod"

import { createOrder } from "@/app/admin/orders/actions"
import { CustomerFields } from "@/components/admin/orders/customer-fields"
import { DeliveryFields } from "@/components/admin/orders/delivery-fields"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { CheckRow } from "@/components/admin/forms/choices"
import { AmountInput, DateInput, SelectInput, TextAreaInput, TextInput } from "@/components/admin/forms/controls"
import { ItemSheet } from "@/components/admin/orders/item-sheet"
import { LineRow } from "@/components/admin/orders/line-row"
import { Money } from "@/components/money"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { toWesternDigits } from "@/lib/format"
import { orderErrorMessage } from "@/lib/orders/errors"
import { toItemInput, type DraftLine } from "@/lib/orders/lines"
import { MAX_ORDER_LINES, newOrderSchema, type NewOrderInput } from "@/lib/orders/schemas"
import { ORDER_STATUS, STATUS_FLOW } from "@/lib/orders/status"
import type { CatalogChoices, DeliveryChoices } from "@/lib/orders/types"
import { cn } from "@/lib/utils"

type FormValues = Omit<NewOrderInput, "items"> & { items: DraftLine[] }
type ValidValues = z.output<typeof newOrderSchema>

const EMPTY: FormValues = {
  idempotency_key: "", // set on the first submit
  status: "new",
  customer: { name: "", phone: "", instagram: "" },
  delivery: {
    wilaya_code: null,
    commune_id: null,
    delivery_type: "office",
    delivery_company_id: null,
    address: "",
    fee: null,
  },
  items: [],
  discount: 0,
  deposit_required: null,
  due_date: "",
  wedding: { is_wedding: false, event_date: "", guest_count: null, theme_notes: "" },
  notes: "",
  internal_notes: "",
}

// Each field's name and where it can be fixed, for the error summary.
const FIELDS: Record<string, [id: string, label: string]> = {
  "customer.name": ["new-customer-name", "اسم الزبونة"],
  "customer.phone": ["new-customer-phone", "الهاتف"],
  "customer.instagram": ["new-customer-instagram", "حساب إنستغرام"],
  items: ["new-items-add", "المنتجات"],
  "delivery.address": ["new-delivery-address", "العنوان"],
  "delivery.fee": ["new-delivery-fee", "رسوم التوصيل"],
  discount: ["new-discount", "الخصم"],
  deposit_required: ["new-deposit", "العربون المطلوب"],
  due_date: ["new-due", "موعد الجاهزية"],
  "wedding.event_date": ["new-event", "تاريخ المناسبة"],
  "wedding.guest_count": ["new-guests", "عدد المدعوين"],
  "wedding.theme_notes": ["new-theme", "تفاصيل المناسبة"],
  notes: ["new-notes", "ملاحظة الزبونة"],
  internal_notes: ["new-internal", "ملاحظاتكِ"],
}

// Errors on a line point at the items.
const field = (path: string) => FIELDS[path] ?? FIELDS.items

type Problem = { path: string; message: string }

function listProblems(errors: object, prefix = ""): Problem[] {
  return Object.entries(errors).flatMap(([key, value]) => {
    if (!value || typeof value !== "object") return []
    const path = prefix ? `${prefix}.${key}` : key
    const message = (value as { message?: unknown }).message
    if (typeof message === "string" && message) return [{ path, message }]
    const root = (value as { root?: { message?: string } }).root?.message
    if (root) return [{ path, message: root }]
    return listProblems(value, path)
  })
}

export function NewOrderForm({
  catalog,
  delivery,
}: {
  catalog: CatalogChoices
  delivery: DeliveryChoices
}) {
  const router = useRouter()
  const form = useForm<FormValues, unknown, ValidValues>({
    // The form keeps display fields on each line; the schema drops them.
    resolver: zodResolver(newOrderSchema) as unknown as Resolver<FormValues, unknown, ValidValues>,
    defaultValues: EMPTY,
    shouldFocusError: false, // the summary takes the focus
  })
  const [editing, setEditing] = useState<{ line: DraftLine | null } | null>(null)
  const [pending, setPending] = useState(false)
  const [problems, setProblems] = useState<{ list: Problem[]; attempt: number } | null>(null)
  const summary = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  useLayoutEffect(() => () => setEditing(null), [])
  useEffect(() => {
    if (problems?.list.length) summary.current?.focus()
  }, [problems])

  const [lines, wilaya, fee, discount, wedding] = useWatch({
    control: form.control,
    name: ["items", "delivery.wilaya_code", "delivery.fee", "discount", "wedding.is_wedding"],
  })
  const errors = form.formState.errors
  const weddingLine = lines.some((line) => line.is_wedding)
  const isWedding = wedding || weddingLine
  const subtotal = lines.reduce((sum, line) => sum + line.display_price * line.qty, 0)
  // With the fee left to the rates, the preview cannot include it.
  const feePending = wilaya !== null && fee === null
  // `|| 0`: an empty fee, or text the amount parser refused (NaN), is left out of the preview.
  const preview = Math.max(subtotal + (fee || 0) - (discount || 0), 0)

  function setLines(next: DraftLine[]) {
    form.setValue("items", next, { shouldValidate: form.formState.isSubmitted })
  }

  function saveLine(line: DraftLine) {
    const exists = lines.some((l) => l.id === line.id)
    setLines(exists ? lines.map((l) => (l.id === line.id ? line : l)) : [...lines, line])
    setEditing(null)
  }

  async function create(data: ValidValues) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setProblems(null)
    try {
      const result = await createOrder({
        ...data,
        items: form.getValues("items").map(toItemInput),
      })
      if (!result.ok) {
        toast.error(orderErrorMessage(result.error))
        return
      }
      toast.success(`أُضيفت الطلبية ${result.data.ref}`)
      // This screen is kept alive after leaving it: start the next order clean.
      form.reset(EMPTY)
      router.push(`/admin/orders/${result.data.id}`)
    } catch (error) {
      unstable_rethrow(error)
      console.error(error)
      // The key is kept: sending again cannot create the order twice.
      toast.error(orderErrorMessage("unavailable"))
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  function showProblems(invalid: object) {
    setProblems((previous) => ({
      list: listProblems(invalid),
      attempt: (previous?.attempt ?? 0) + 1,
    }))
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (!form.getValues("idempotency_key")) {
      form.setValue("idempotency_key", crypto.randomUUID())
    }
    void form.handleSubmit(create, showProblems)(event)
  }

  return (
    <>
      <form noValidate className="flex flex-col gap-4" onSubmit={onSubmit}>
        {problems && problems.list.length > 0 && (
          <div
            key={problems.attempt}
            ref={summary}
            role="alert"
            tabIndex={-1}
            className="rounded-2xl bg-destructive-soft p-4 text-destructive-soft-foreground"
          >
            <p className="flex items-center gap-2 font-semibold">
              <CircleAlert aria-hidden className="size-5" strokeWidth={1.75} />
              لم يتم الحفظ. صحّحي ما يلي:
            </p>
            <ul>
              {problems.list.map((problem) => {
                const [id, label] = field(problem.path)
                return (
                  <li key={problem.path}>
                    <a
                      href={`#${id}`}
                      className="inline-flex min-h-11 items-center underline"
                      onClick={(event) => {
                        event.preventDefault()
                        const target = document.getElementById(id)
                        target?.scrollIntoView({ block: "center" })
                        target?.focus({ preventScroll: true })
                      }}
                    >
                      {label}: {problem.message}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <Block title="الزبونة">
          <Controller
            control={form.control}
            name="customer"
            render={({ field }) => (
              <CustomerFields
                idPrefix="new-customer"
                value={field.value}
                onChange={field.onChange}
                errors={{
                  name: errors.customer?.name?.message,
                  phone: errors.customer?.phone?.message,
                  instagram: errors.customer?.instagram?.message,
                }}
              />
            )}
          />
        </Block>

        <Block title="المنتجات">
          {lines.length > 0 && (
            <ul className="divide-y">
              {lines.map((line) => (
                <li key={line.id}>
                  <LineRow line={line} onClick={() => setEditing({ line })} />
                </li>
              ))}
            </ul>
          )}
          {lines.length < MAX_ORDER_LINES && (
            <Button
              id="new-items-add"
              type="button"
              variant="outline"
              className={cn(outlineButton, "gap-2")}
              aria-describedby={errors.items ? "new-items-error" : undefined}
              onClick={() => setEditing({ line: null })}
            >
              <Plus aria-hidden className="size-5" strokeWidth={1.75} />
              إضافة منتج
            </Button>
          )}
          {errors.items?.message && (
            <p id="new-items-error" className="text-sm text-destructive">
              {errors.items.message}
            </p>
          )}
        </Block>

        <Block title="التوصيل">
          <Controller
            control={form.control}
            name="delivery"
            render={({ field }) => (
              <DeliveryFields
                idPrefix="new-delivery"
                choices={delivery}
                value={field.value}
                onChange={(value) => field.onChange({ ...field.value, ...value })}
                fee={field.value.fee}
                onFeeChange={(next) => field.onChange({ ...field.value, fee: next })}
                feeError={errors.delivery?.fee?.message}
                addressError={errors.delivery?.address?.message}
                automaticFee
              />
            )}
          />
        </Block>

        <Block title="الخصم والعربون">
          <Controller
            control={form.control}
            name="discount"
            render={({ field, fieldState }) => (
              <AmountInput
                id="new-discount"
                label="الخصم"
                value={field.value}
                onChange={(value) => field.onChange(value ?? 0)}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="deposit_required"
            render={({ field, fieldState }) => (
              <AmountInput
                id="new-deposit"
                label="العربون المطلوب"
                optional
                placeholder="تلقائي"
                hint="اتركيه فارغاً ليُحسب حسب إعدادات العربون."
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </Block>

        <Block title="الموعد والمناسبة">
          <Controller
            control={form.control}
            name="due_date"
            render={({ field, fieldState }) => (
              <DateInput
                id="new-due"
                label="موعد الجاهزية"
                optional
                hint="اتركيه فارغاً ليُحسب من مدة التحضير أو تاريخ المناسبة."
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          {!weddingLine && (
            <CheckRow
              checked={wedding}
              onChange={(checked) => form.setValue("wedding.is_wedding", checked)}
            >
              طلبية توزيعات العروس
            </CheckRow>
          )}
          {isWedding && (
            <>
              <Controller
                control={form.control}
                name="wedding.event_date"
                render={({ field, fieldState }) => (
                  <DateInput
                    id="new-event"
                    label="تاريخ المناسبة"
                    optional
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="wedding.guest_count"
                render={({ field, fieldState }) => (
                  <TextInput
                    id="new-guests"
                    label="عدد المدعوين"
                    optional
                    inputMode="numeric"
                    ltr
                    value={field.value === null ? "" : String(field.value)}
                    onChange={(value) => {
                      const digits = toWesternDigits(value).replace(/\D/g, "").slice(0, 6)
                      field.onChange(digits ? Number(digits) : null)
                    }}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="wedding.theme_notes"
                render={({ field, fieldState }) => (
                  <TextAreaInput
                    id="new-theme"
                    label="تفاصيل المناسبة"
                    optional
                    maxLength={1000}
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </>
          )}
        </Block>

        <Block title="الحالة والملاحظات">
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <SelectInput
                id="new-status"
                label="حالة الطلبية"
                value={field.value}
                onChange={field.onChange}
                options={STATUS_FLOW.map((value) => ({ value, label: ORDER_STATUS[value].label }))}
              />
            )}
          />
          <Controller
            control={form.control}
            name="notes"
            render={({ field, fieldState }) => (
              <TextAreaInput
                id="new-notes"
                label="ملاحظة الزبونة"
                optional
                maxLength={1000}
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="internal_notes"
            render={({ field, fieldState }) => (
              <TextAreaInput
                id="new-internal"
                label="ملاحظاتكِ"
                optional
                hint="لا تظهر للزبونة."
                maxLength={2000}
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </Block>

        {/* Stays in reach above the tab bar. */}
        <div className="sticky bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))] z-30 -mx-4 flex items-center gap-4 bg-card px-4 py-3 shadow-bar md:-mx-6 md:px-6 lg:bottom-0 lg:mx-0 lg:rounded-t-2xl lg:px-4">
          <p className="flex shrink-0 flex-col">
            <span className="text-xs text-muted-foreground">
              {feePending ? "دون التوصيل" : "المجموع"}
            </span>
            <Money amount={preview} className="text-xl font-semibold" />
          </p>
          <SubmitButton pending={pending} className="flex-1">
            حفظ الطلبية
          </SubmitButton>
        </div>
      </form>

      {/* Outside the form: React would carry the sheet's submit up to it. */}
      <ItemSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        catalog={catalog}
        line={editing?.line ?? null}
        stored={false}
        onSave={saveLine}
        onRemove={
          editing?.line
            ? () => {
                setLines(lines.filter((l) => l.id !== editing.line!.id))
                setEditing(null)
              }
            : undefined
        }
      />
    </>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border bg-card p-4">
      {/* Floated so the legend sits inside the sheet like a normal heading. */}
      <legend className="float-start mb-3 w-full text-lg font-semibold">{title}</legend>
      <div className="clear-both flex flex-col gap-4">{children}</div>
    </fieldset>
  )
}
