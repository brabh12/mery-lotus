"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Check, CircleAlert, LoaderCircle, MessageCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { submitBooking, type BookingFailure, type SubmitBookingResult } from "@/app/atelier/actions"
import { chipClass } from "@/components/chip"
import { Money } from "@/components/money"
import { BrandHeader } from "@/components/order/brand-header"
import { LotusDraw } from "@/components/order/lotus-draw"
import { control, primaryButton, secondaryButton, textArea, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { WorkshopWhen } from "@/components/workshops/when"
import { afterTap } from "@/lib/after-tap"
import { countSeats } from "@/lib/finance/text"
import { formatNumber, normalizePhoneDZ } from "@/lib/format"
import type { PublicWorkshop } from "@/lib/rpc-types"
import { MESSAGES } from "@/lib/schemas/order"
import { bookingFormSchema, type BookingFormValues } from "@/lib/schemas/workshop-booking"
import { whatsappUrl } from "@/lib/whatsapp"
import { workshopDay } from "@/lib/workshops/text"
import { cn } from "@/lib/utils"

// withoutContact: the message when no WhatsApp number is set (the usual one invites a message).
type Problem = { message: string; withoutContact?: string; contact?: boolean; refresh?: boolean }
type Reason = BookingFailure | "network"

const UNAVAILABLE: Problem = {
  message: "تعذّر إرسال الحجز الآن. أعيدي المحاولة بعد قليل.",
  contact: true,
}

// Deliberately says nothing about why.
const REFUSED: Problem = {
  message: "تعذّر إرسال الحجز. يمكنكِ مراسلتنا مباشرة.",
  withoutContact: "تعذّر إرسال الحجز. أعيدي المحاولة لاحقاً.",
  contact: true,
}

const PROBLEMS: Partial<Record<Reason, Problem>> = {
  network: { message: "تعذّر الاتصال. تحققي من اتصال الإنترنت ثم أعيدي المحاولة." },
  invalid: { message: "راجعي بيانات الحجز ثم أعيدي المحاولة." },
  rate_limited: {
    message: "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً، أو راسلينا مباشرة.",
    withoutContact: "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً.",
    contact: true,
  },
  rejected: REFUSED,
  ML_WORKSHOP_FULL: {
    message: "لم يعد هذا العدد من المقاعد متاحاً. راجعي المقاعد المتبقية ثم أعيدي الإرسال.",
    refresh: true,
  },
  ML_WORKSHOP_UNAVAILABLE: {
    message: "لم يعد الحجز متاحاً في هذه الورشة.",
    contact: true,
    refresh: true,
  },
  ML_SEAT_LIMIT: {
    message: "تعذّر حجز هذا العدد من المقاعد بهذا الرقم. راسلينا لإضافة مقاعد.",
    withoutContact: "تعذّر حجز هذا العدد من المقاعد بهذا الرقم. اختاري عدداً أقل.",
    contact: true,
  },
  ML_INVALID_PHONE: { message: MESSAGES.phone },
  ML_INVALID_CUSTOMER: { message: "راجعي الاسم ورقم الهاتف." },
}

// A key per workshop, kept for this tab until the booking succeeds: if the reply is lost and the
// page is reloaded, sending again returns the same booking.
function bookingKey(workshopId: string, fallback: { current: string }): string {
  // randomUUID needs a recent browser and https; getRandomValues works everywhere.
  fallback.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
  try {
    const storageKey = `ml.booking-key.${workshopId}`
    const stored = sessionStorage.getItem(storageKey)
    if (stored) return stored
    sessionStorage.setItem(storageKey, fallback.current)
  } catch {
    // Storage blocked: the key in memory still stops double submits.
  }
  return fallback.current
}

function dropBookingKey(workshopId: string, fallback: { current: string }) {
  fallback.current = ""
  try {
    sessionStorage.removeItem(`ml.booking-key.${workshopId}`)
  } catch {
    // Nothing was stored.
  }
}

type Done = Extract<SubmitBookingResult, { ok: true }> & { name: string }

// The whole page body: the workshop with its form, a closed notice, or the confirmation. It
// stays mounted when the seat count refreshes, so a confirmation is never replaced.
export function BookingFlow({
  workshop,
  children,
}: {
  workshop: PublicWorkshop
  children: ReactNode // the workshop's details
}) {
  const shopName = workshop.shop_name ?? "Mery's LotuS"
  const [done, setDone] = useState<Done | null>(null)

  const closed = workshop.has_started
    ? {
        title: "انتهى التسجيل في هذه الورشة",
        message: "تابعينا لمعرفة المواعيد القادمة.",
      }
    : workshop.remaining_seats === 0
      ? { title: "اكتملت المقاعد", message: "لم يبقَ مقعد متاح في هذا الموعد." }
      : null
  const contactUrl = whatsappUrl(
    workshop.whatsapp_number,
    `مرحباً، أستفسر عن ورشة «${workshop.title}» يوم ${workshopDay(workshop.starts_at)}.`
  )

  return (
    <main
      data-booking-page
      className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:p-6 [&_.lucide]:stroke-[1.75]"
    >
      {done ? (
        <Confirmation
          workshop={workshop}
          done={done}
          onAgain={closed ? null : () => setDone(null)}
        />
      ) : (
        <>
          <BrandHeader shopName={shopName} />
          <div className="flex flex-col gap-3">
            <h1 className="text-2xl font-semibold wrap-anywhere">
              <bdi>{workshop.title}</bdi>
            </h1>
            {children}
          </div>
          {closed ? (
            <section className="flex flex-col items-center gap-2 rounded-xl border bg-card p-6 text-center">
              <h2 className="text-xl font-semibold">{closed.title}</h2>
              <p className="text-muted-foreground">{closed.message}</p>
              {contactUrl ? (
                <Button asChild variant="secondary" className={`${secondaryButton} mt-3 w-full`}>
                  <a href={contactUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden />
                    مراسلتنا على واتساب
                  </a>
                </Button>
              ) : null}
            </section>
          ) : (
            <BookingForm workshop={workshop} contactUrl={contactUrl} onDone={setDone} />
          )}
        </>
      )}
    </main>
  )
}

function BookingForm({
  workshop,
  contactUrl,
  onDone,
}: {
  workshop: PublicWorkshop
  contactUrl: string | null
  onDone: (done: Done) => void
}) {
  const router = useRouter()
  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: { name: "", phone: "", seats: 1, notes: "" },
    mode: "onTouched",
  })
  const seats = useWatch({ control: form.control, name: "seats" })
  const [problem, setProblem] = useState<Problem | null>(null)
  const [sending, setSending] = useState(false)
  const busy = useRef(false)
  const keyRef = useRef("")
  const honeypot = useRef<HTMLInputElement>(null)
  const alert = useRef<HTMLDivElement>(null)

  const available = Math.min(workshop.max_seats, workshop.remaining_seats)
  const choices = Array.from({ length: available }, (_, index) => index + 1)

  // Fewer seats may remain after a refresh than were chosen.
  useEffect(() => {
    if (form.getValues("seats") > available) form.setValue("seats", available)
  }, [available, form])

  useEffect(() => {
    if (!problem) return
    alert.current?.scrollIntoView({ block: "center" })
    alert.current?.focus({ preventScroll: true })
  }, [problem])

  function fail(reason: Reason) {
    const found = PROBLEMS[reason] ?? UNAVAILABLE
    const next =
      !contactUrl && found.withoutContact ? { ...found, message: found.withoutContact } : found
    setProblem(next)
    if (next.refresh) router.refresh()
  }

  async function send(values: BookingFormValues) {
    let result: SubmitBookingResult
    try {
      result = await submitBooking({
        ...values,
        workshop_id: workshop.id,
        idempotency_key: bookingKey(workshop.id, keyRef),
        honeypot: honeypot.current?.value ?? "",
      })
    } catch {
      return fail("network")
    }
    if (!result.ok) return fail(result.reason)

    dropBookingKey(workshop.id, keyRef)
    onDone({ ...result, name: values.name.trim() })
    router.refresh() // the seat count has changed
  }

  // A second tap while the first is on its way does nothing.
  async function submitOnce(values: BookingFormValues) {
    if (busy.current) return
    busy.current = true
    setSending(true)
    setProblem(null)
    try {
      await send(values)
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(submitOnce)(event)}
      aria-labelledby="booking-title"
      className="flex flex-col gap-5"
    >
      <h2 id="booking-title" className="text-xl font-semibold">
        حجز مقعد
      </h2>

      <Controller
        control={form.control}
        name="seats"
        render={({ field }) => (
          <fieldset className="flex flex-col">
            <legend className="mb-2 text-sm font-medium">عدد المقاعد</legend>
            <div className="flex flex-wrap gap-2">
              {choices.map((choice) => {
                const checked = field.value === choice
                return (
                  <label
                    key={choice}
                    className={chipClass(checked, "h-12 min-w-14 text-base")}
                  >
                    <input
                      type="radio"
                      name="seats"
                      className="sr-only"
                      checked={checked}
                      onChange={() => field.onChange(choice)}
                    />
                    {checked ? <Check aria-hidden className="size-4" /> : null}
                    <bdi dir="ltr" className="tabular-nums">
                      {formatNumber(choice)}
                    </bdi>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}
      />

      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="booking-name">الاسم الكامل</FieldLabel>
            <Input
              {...field}
              onBlur={() => afterTap(field.onBlur)}
              id="booking-name"
              autoComplete="name"
              maxLength={100}
              className={control}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.error ? "booking-name-error" : undefined}
            />
            <FieldError id="booking-name-error" errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="phone"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="booking-phone">رقم الهاتف</FieldLabel>
            <Input
              {...field}
              id="booking-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              maxLength={30}
              className={`${control} text-end tabular-nums`}
              aria-invalid={fieldState.invalid}
              aria-describedby="booking-phone-help booking-phone-error"
              onBlur={() =>
                afterTap(() => {
                  // Show the number the way it will be saved (+213… becomes 0…).
                  const typed = form.getValues(field.name)
                  const value = normalizePhoneDZ(typed)
                  if (value !== typed) field.onChange(value)
                  field.onBlur()
                })
              }
            />
            <FieldDescription id="booking-phone-help">
              رقم محمول نتواصل معكِ عليه لتأكيد الحجز.
            </FieldDescription>
            <FieldError id="booking-phone-error" errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="notes"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="booking-notes">
              ملاحظة <span className="font-normal text-muted-foreground">(اختياري)</span>
            </FieldLabel>
            <Textarea
              {...field}
              onBlur={() => afterTap(field.onBlur)}
              id="booking-notes"
              maxLength={500}
              className={textArea}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.error ? "booking-notes-error" : undefined}
            />
            <FieldError id="booking-notes-error" errors={[fieldState.error]} />
          </Field>
        )}
      />

      {/* Honeypot: people never see or reach it, form-filling bots do. */}
      <div aria-hidden="true" className="sr-only">
        <input ref={honeypot} type="text" name="ml_extra" tabIndex={-1} autoComplete="off" />
      </div>

      {problem ? (
        <div
          ref={alert}
          role="alert"
          tabIndex={-1}
          className="flex flex-col gap-2 rounded-xl border border-destructive bg-destructive-soft p-4 text-destructive-soft-foreground outline-none"
        >
          <p className="flex items-start gap-2">
            <CircleAlert aria-hidden className="mt-1 size-5 shrink-0" />
            {problem.message}
          </p>
          {problem.contact && contactUrl ? (
            <a href={contactUrl} target="_blank" rel="noopener noreferrer" className={textButton}>
              <MessageCircle aria-hidden className="size-4" />
              مراسلتنا على واتساب
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-t pt-4">
        <p className="flex items-baseline justify-between gap-3 text-xl font-semibold">
          <span>المجموع</span>
          {/* A preview only: the database computes the amount that is recorded. */}
          <span aria-live="polite">
            {workshop.price_per_seat === 0 ? (
              "مجاناً"
            ) : (
              <Money amount={seats * workshop.price_per_seat} />
            )}
          </span>
        </p>
        <Button type="submit" disabled={sending} aria-busy={sending} className={cn(primaryButton, "w-full gap-2")}>
          {sending ? (
            <>
              <LoaderCircle aria-hidden className="size-5 animate-spin" />
              جارٍ إرسال الحجز…
            </>
          ) : (
            "إرسال الحجز"
          )}
        </Button>
      </div>
    </form>
  )
}

function Confirmation({
  workshop,
  done,
  onAgain,
}: {
  workshop: PublicWorkshop
  done: Done
  onAgain: (() => void) | null
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])

  const contactUrl = whatsappUrl(
    workshop.whatsapp_number,
    `مرحباً، أرسلتُ حجزاً في ورشة «${workshop.title}» يوم ${workshopDay(workshop.starts_at)} باسم ${done.name} (${countSeats(done.seats)}).`
  )

  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-4 text-center">
        <LotusDraw />
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold outline-none">
          وصلنا حجزكِ، شكراً لكِ.
        </h1>
        <p className="text-muted-foreground">
          {done.amount_due > 0 ? "نتواصل معكِ لتأكيده والاتفاق على طريقة الدفع." : "نتواصل معكِ لتأكيده."}
        </p>
      </div>

      <dl className="flex flex-col divide-y rounded-xl border bg-card px-4">
        <div className="flex flex-col py-3">
          <dt className="text-sm text-muted-foreground">الورشة</dt>
          <dd className="font-semibold wrap-anywhere">
            <bdi>{workshop.title}</bdi>
          </dd>
        </div>
        <div className="flex flex-col py-3">
          <dt className="text-sm text-muted-foreground">الموعد</dt>
          <dd>
            <WorkshopWhen startsAt={workshop.starts_at} endsAt={workshop.ends_at} />
          </dd>
        </div>
        {workshop.place ? (
          <div className="flex flex-col py-3">
            <dt className="text-sm text-muted-foreground">المكان</dt>
            <dd className="wrap-anywhere">
              <bdi>{workshop.place}</bdi>
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3 py-3">
          <dt className="text-muted-foreground">المقاعد</dt>
          <dd className="font-semibold">{countSeats(done.seats)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-3 text-xl font-semibold">
          <dt>المبلغ</dt>
          <dd>{done.amount_due === 0 ? "مجاناً" : <Money amount={done.amount_due} />}</dd>
        </div>
      </dl>

      <div className="flex flex-col items-center gap-2">
        {contactUrl ? (
          <Button asChild variant="secondary" className={`${secondaryButton} w-full`}>
            <a href={contactUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden />
              إرسال رسالة على واتساب
            </a>
          </Button>
        ) : null}
        {onAgain ? (
          <button type="button" className={`${textButton} text-base`} onClick={onAgain}>
            حجز آخر
          </button>
        ) : null}
      </div>
    </>
  )
}
