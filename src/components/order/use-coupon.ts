import { useEffect, useState } from "react"

import { checkCoupon, type CouponResult } from "@/app/order/actions"
import type { CouponErrorCode } from "@/lib/rpc-types"
import type { OrderLineValues } from "@/lib/schemas/order"

const FAILED: CouponResult = { ok: false, reason: "unavailable", min_subtotal: null }

type Checked = { key: string; code: string; result: CouponResult }

// The state of the code kept in the draft. The amount only ever comes from the server, which is
// asked again when the cart or its prices change.
export function useCoupon(cart: {
  code: string // "": none
  items: OrderLineValues[]
  phone: string // as typed; never sent with a check
  subtotal: number // changes when a promotion starts or ends
}) {
  const [checked, setChecked] = useState<Checked | null>(null)
  // Used before with this phone. Only sending the order can tell: a check does not know it, so its
  // answer must not bring the discount back.
  const [usedUp, setUsedUp] = useState<string | null>(null)
  const { code, items, phone, subtotal } = cart
  const buyer = JSON.stringify([code, phone])
  const spent = code !== "" && usedUp === buyer
  const keyOf = (value: string) => JSON.stringify([value, items, subtotal])
  const key = keyOf(code)
  const wanted = code !== "" && items.length > 0 && !spent
  const settled = checked?.key === key

  useEffect(() => {
    if (!wanted || settled) return
    let cancelled = false
    // Waits for a pause: the quantity is often changed several times in a row.
    const timer = setTimeout(async () => {
      const [value, lines] = JSON.parse(key) as [string, OrderLineValues[]]
      const result = await checkCoupon({ code: value, items: lines }).catch(() => FAILED)
      if (!cancelled) setChecked({ key, code: value, result })
    }, 600)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [wanted, settled, key])

  // While a change is being checked, the last known amount stays on screen.
  const last = wanted && checked?.code === code ? checked.result : null
  const result: CouponResult | null = spent
    ? { ok: false, reason: "ML_COUPON_USED_UP", min_subtotal: null }
    : last
  return {
    result,
    checking: wanted && !settled,
    discount: result?.ok ? Math.min(result.discount, subtotal) : 0,
    // A code typed now, before it is kept.
    async check(value: string): Promise<CouponResult> {
      setUsedUp(null)
      const next = await checkCoupon({ code: value, items }).catch(() => FAILED)
      setChecked({ key: keyOf(value), code: value, result: next })
      return next
    },
    // The order was refused because of the code.
    refuse(reason: CouponErrorCode) {
      if (reason === "ML_COUPON_USED_UP") setUsedUp(buyer)
      else setChecked({ key, code, result: { ok: false, reason, min_subtotal: null } })
    },
    recheck: () => setChecked(null),
  }
}
