"use client"

// Shared by every section of the order page: how to send a change, the confirmation required once
// an order is delivered, and how failures are reported.
import { unstable_rethrow, useRouter } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { isStale, orderErrorMessage, type ActionResult } from "@/lib/orders/errors"
import type { OrderStatus } from "@/lib/rpc-types"

type Guarded = { orderId: string; confirmDelivered: boolean }

type OrderContextValue = {
  orderId: string
  status: OrderStatus
  // Resolves false when the owner backs out of editing a delivered order.
  confirmEdit: () => Promise<boolean>
  // Calls a server action and reports a failure. true when it succeeded.
  send: <T>(
    call: () => Promise<ActionResult<T>>,
    success?: string,
    undo?: () => void // offered on the success message
  ) => Promise<boolean>
}

const OrderContext = createContext<OrderContextValue | null>(null)

export function OrderProvider({
  orderId,
  status,
  children,
}: {
  orderId: string
  status: OrderStatus
  children: ReactNode
}) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const answer = useRef<((confirmed: boolean) => void) | null>(null)

  const settle = useCallback((confirmed: boolean) => {
    setAsking(false)
    answer.current?.(confirmed)
    answer.current = null
  }, [])

  // Leaving the page answers "no" to an open question.
  useLayoutEffect(() => () => settle(false), [settle])

  const confirmEdit = useCallback(() => {
    if (status !== "delivered") return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      answer.current = resolve
      setAsking(true)
    })
  }, [status])

  const send = useCallback(
    async <T,>(call: () => Promise<ActionResult<T>>, success?: string, undo?: () => void) => {
      try {
        const result = await call()
        if (result.ok) {
          if (success) {
            toast.success(
              success,
              undo ? { duration: 8000, action: { label: "تراجع", onClick: undo } } : undefined
            )
          }
          return true
        }
        toast.error(orderErrorMessage(result.error))
        if (isStale(result.error)) router.refresh()
      } catch (error) {
        unstable_rethrow(error) // a redirect to sign-in
        console.error(error)
        toast.error(orderErrorMessage("unavailable"))
      }
      return false
    },
    [router]
  )

  return (
    <OrderContext value={{ orderId, status, confirmEdit, send }}>
      {children}
      <ConfirmDialog
        open={asking}
        title="هذه الطلبية مُسلّمة"
        description="أي تعديل الآن يغيّر طلبية منتهية وقد يغيّر الحسابات. هل تريدين المتابعة؟"
        confirmLabel="متابعة التعديل"
        onConfirm={() => settle(true)}
        onCancel={() => settle(false)}
      />
    </OrderContext>
  )
}

export function useOrder() {
  const value = useContext(OrderContext)
  if (!value) throw new Error("useOrder needs OrderProvider")
  return value
}

// One change from a form or a button: confirm if delivered, send, track "pending".
export function useMutation() {
  const order = useOrder()
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  // Not a transition: React would hold back the confirmation dialog until the action ended.
  async function mutate<T>(
    action: (guarded: Guarded) => Promise<ActionResult<T>>,
    success?: string
  ): Promise<boolean> {
    if (busy.current) return false
    busy.current = true
    try {
      if (!(await order.confirmEdit())) return false
      setPending(true)
      return await order.send(
        () => action({ orderId: order.orderId, confirmDelivered: order.status === "delivered" }),
        success
      )
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return { pending, mutate }
}
