"use client"

import { CircleAlert, CircleCheckBig, Loader2, Star } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"

import { submitReview } from "@/app/(store)/review/[token]/actions"
import { FieldMessage } from "@/components/field-message"
import { control, primaryButton, textArea } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { REVIEW_BODY_MAX, REVIEW_NAME_MAX, reviewSchema, type ReviewInput } from "@/lib/store/review-schema"
import { cn } from "@/lib/utils"

const RATINGS = ["سيئة", "دون المتوقع", "مقبولة", "جيدة", "ممتازة"]

const PROBLEMS = {
  invalid: "تعذّر إرسال رأيكِ. راجعي الحقول ثم أعيدي المحاولة.",
  rate_limited: "وصلتنا محاولات كثيرة. أعيدي المحاولة بعد ساعة.",
  closed: "لم يعد من الممكن إرسال رأي في هذه القطعة.",
  unavailable: "تحققي من اتصال الإنترنت ثم أعيدي المحاولة.",
}

type Errors = Partial<Record<keyof ReviewInput, string>>

export function ReviewForm({
  token,
  productId,
  productName,
  firstName,
  reviewed,
}: {
  token: string
  productId: string
  productName: string
  firstName: string
  reviewed: boolean
}) {
  const id = useId()
  const [rating, setRating] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [state, setState] = useState<"open" | "sending" | "sent">("open")
  const form = useRef<HTMLFormElement>(null)

  if (reviewed || state === "sent") {
    return (
      <p role="status" className="flex items-start gap-2">
        <CircleCheckBig aria-hidden className="mt-1 size-5 shrink-0 text-success" strokeWidth={1.75} />
        {state === "sent" ? "شكراً لكِ. يظهر رأيكِ في المتجر بعد موافقتنا عليه." : "وصلنا رأيكِ في هذه القطعة، شكراً لكِ."}
      </p>
    )
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state === "sending") return
    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? "")
    const input: ReviewInput = {
      token,
      product_id: productId,
      rating,
      body: text("body"),
      display_name: text("display_name"),
      honeypot: text("ml_extra"),
    }
    const parsed = reviewSchema.safeParse(input)
    const found: Errors = {}
    for (const issue of parsed.error?.issues ?? []) found[issue.path[0] as keyof ReviewInput] ??= issue.message
    setErrors(found)
    setProblem(null)
    if (!parsed.success) {
      const first = (["rating", "body", "display_name"] as const).find((name) => found[name])
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    setState("sending")
    const result = await submitReview(input).catch(() => ({ ok: false, reason: "unavailable" }) as const)
    if (result.ok) return setState("sent")
    setState("open")
    setProblem(PROBLEMS[result.reason])
  }

  const describe = (name: keyof Errors) => (errors[name] ? `${id}-${name}` : undefined)

  return (
    <form ref={form} noValidate onSubmit={send} className="flex flex-col gap-5">
      <fieldset aria-describedby={describe("rating")}>
        <legend className="text-sm font-medium">تقييمكِ</legend>
        <div className="-ms-2 flex flex-wrap items-center">
          {RATINGS.map((label, index) => (
            <label
              key={label}
              className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="rating"
                className="sr-only"
                checked={rating === index + 1}
                onChange={() => {
                  setRating(index + 1)
                  setErrors({ ...errors, rating: undefined })
                }}
              />
              <Star
                aria-hidden
                className={cn("size-7", index < rating ? "fill-primary text-primary" : "text-input")}
                strokeWidth={1.75}
              />
              <span className="sr-only">
                {index + 1} من 5، {label}
              </span>
            </label>
          ))}
          <span aria-hidden className="ms-2 text-sm text-muted-foreground">
            {RATINGS[rating - 1]}
          </span>
        </div>
        <FieldMessage id={`${id}-rating`}>{errors.rating}</FieldMessage>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-text`} className="text-sm font-medium">
          رأيكِ <span className="font-normal text-muted-foreground">(اختياري)</span>
        </label>
        <Textarea
          id={`${id}-text`}
          name="body"
          maxLength={REVIEW_BODY_MAX}
          aria-invalid={!!errors.body}
          aria-describedby={describe("body")}
          className={textArea}
        />
        <FieldMessage id={`${id}-body`}>{errors.body}</FieldMessage>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-name`} className="text-sm font-medium">
          الاسم الذي يظهر مع رأيكِ
        </label>
        <Input
          id={`${id}-name`}
          name="display_name"
          defaultValue={firstName}
          maxLength={REVIEW_NAME_MAX}
          autoComplete="off"
          aria-invalid={!!errors.display_name}
          aria-describedby={describe("display_name")}
          className={control}
        />
        <FieldMessage id={`${id}-display_name`}>{errors.display_name}</FieldMessage>
      </div>

      {/* Honeypot: people never see or reach it, form-filling bots do. */}
      <div aria-hidden="true" className="sr-only">
        <input type="text" name="ml_extra" tabIndex={-1} autoComplete="off" />
      </div>

      {problem && (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
          {problem}
        </p>
      )}
      <Button
        type="submit"
        disabled={state === "sending"}
        aria-label={state === "sending" ? undefined : `إرسال الرأي في ${productName}`}
        className={`${primaryButton} w-full`}
      >
        {state === "sending" ? (
          <>
            <Loader2 aria-hidden className="animate-spin" />
            جارٍ الإرسال…
          </>
        ) : (
          "إرسال الرأي"
        )}
      </Button>
    </form>
  )
}
