"use client"

import { Check, CircleAlert, LoaderCircle } from "lucide-react"
import { useRef, useState } from "react"

import type { CouponResult } from "@/app/order/actions"
import { FieldMessage } from "@/components/field-message"
import { Money } from "@/components/money"
import { couponMessage } from "@/components/order/problems"
import { control, outlineButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isCouponCode, MESSAGES, normalizeCoupon } from "@/lib/schemas/order"

// Another cart could use the code: keep it, so it applies as soon as the cart allows it.
const KEPT = new Set(["ML_COUPON_MINIMUM", "ML_COUPON_NOT_APPLICABLE", "ML_COUPON_QUOTE"])

export function CouponField({
  code,
  result,
  checking,
  discount,
  onCheck,
  onKeep,
  onRemove,
  onRetry,
}: {
  code: string // the code kept in the cart, "" for none
  result: CouponResult | null
  checking: boolean
  discount: number
  onCheck: (code: string) => Promise<CouponResult>
  onKeep: (code: string) => void
  onRemove: () => void
  onRetry: () => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function apply() {
    if (busy) return
    const typed = normalizeCoupon(text)
    if (!isCouponCode(typed)) {
      setError(MESSAGES.couponCode)
      input.current?.focus()
      return
    }
    setBusy(true)
    const answer = await onCheck(typed)
    setBusy(false)
    if (answer.ok || KEPT.has(answer.reason)) {
      setText("")
      setError(undefined)
      setOpen(false)
      onKeep(typed)
    } else {
      setError(couponMessage(answer))
      input.current?.focus()
    }
  }

  if (code) {
    const refused = result && !result.ok ? result : null
    return (
      <div className="flex flex-col gap-1 rounded-xl border bg-card py-2 ps-4 pe-2" aria-busy={checking}>
        <div className="flex items-center gap-2">
          {refused ? (
            <CircleAlert aria-hidden className="size-5 shrink-0 text-destructive" />
          ) : checking ? (
            <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <Check aria-hidden className="size-5 shrink-0 text-success" />
          )}
          <p className="min-w-0 flex-1">
            الكود{" "}
            <bdi dir="ltr" className="font-semibold break-words">
              {code}
            </bdi>
          </p>
          {refused && !checking && ["unavailable", "rate_limited"].includes(refused.reason) && (
            <button type="button" className={textButton} onClick={onRetry}>
              إعادة المحاولة
            </button>
          )}
          <button
            type="button"
            className={textButton}
            aria-label={`حذف الكود ${code}`}
            onClick={onRemove}
          >
            حذف
          </button>
        </div>
        <p role="status" className="pe-2 pb-1 text-sm">
          {refused ? (
            <span className="text-destructive">{couponMessage(refused)}</span>
          ) : checking ? (
            <span className="text-muted-foreground">جارٍ التحقق من الكود…</span>
          ) : (
            <>
              خصم <Money amount={discount} className="font-semibold" />.{" "}
              <span className="text-muted-foreground">لا يشمل الكود المنتجات المخفّضة والعلب.</span>
            </>
          )}
        </p>
      </div>
    )
  }

  if (!open) {
    return (
      <button
        type="button"
        className={`${textButton} -ms-2 self-start text-base`}
        onClick={() => {
          setOpen(true)
          requestAnimationFrame(() => input.current?.focus())
        }}
      >
        لديّ كود تخفيض
      </button>
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void apply()
      }}
    >
      <label htmlFor="coupon-code" className="text-sm font-medium">
        كود التخفيض
      </label>
      <div className="flex gap-2">
        <Input
          ref={input}
          id="coupon-code"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          maxLength={40}
          value={text}
          aria-invalid={!!error}
          aria-describedby={error ? "coupon-error" : undefined}
          className={`${control} min-w-0 flex-1 text-end`}
          onChange={(event) => {
            setText(event.target.value)
            setError(undefined)
          }}
        />
        <Button
          type="submit"
          variant="outline"
          className={`${outlineButton} min-w-24`}
          disabled={busy || text.trim() === ""}
        >
          {busy && <LoaderCircle aria-hidden className="animate-spin" />}
          {busy ? "جارٍ التحقق…" : "تطبيق"}
        </Button>
      </div>
      <FieldMessage id="coupon-error">{error}</FieldMessage>
    </form>
  )
}
