"use client"

// One tap confirms an order from the home screen, with an undo. A missing deposit asks first.
import { Check } from "lucide-react"
import { unstable_rethrow } from "next/navigation"
import { useLayoutEffect, useState, useTransition } from "react"
import { toast } from "sonner"

import { changeStatus } from "@/app/admin/orders/actions"
import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { secondaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import { orderErrorMessage } from "@/lib/orders/errors"
import { cn } from "@/lib/utils"

// Never rejects: a lost connection becomes a message. A redirect to sign-in passes through.
type Waiting = "new" | "awaiting_deposit"

async function move(
  orderId: string,
  from: Waiting | "confirmed",
  to: Waiting | "confirmed"
): Promise<boolean> {
  try {
    const result = await changeStatus({ orderId, from, to, confirmDelivered: false })
    if (!result.ok) toast.error(orderErrorMessage(result.error))
    return result.ok
  } catch (error) {
    unstable_rethrow(error)
    toast.error(orderErrorMessage("unavailable"))
    return false
  }
}

export function ConfirmOrderButton({
  orderId,
  status,
  name,
  depositMissing,
}: {
  orderId: string
  status: Waiting
  name: string
  depositMissing: boolean
}) {
  const [pending, startTransition] = useTransition()
  const [asking, setAsking] = useState(false)
  useLayoutEffect(() => () => setAsking(false), [])

  async function undo() {
    if (await move(orderId, "confirmed", status)) toast.success("أُلغي التأكيد")
  }

  function confirm() {
    setAsking(false)
    startTransition(async () => {
      if (!(await move(orderId, status, "confirmed"))) return
      // The card leaves the list; the toast stays and can put it back.
      toast.success(`تأكدت طلبية ${name}`, {
        duration: 8000,
        action: { label: "تراجع", onClick: () => void undo() },
      })
    })
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        className={cn(secondaryButton, "w-full gap-2 lg:w-auto lg:flex-1")}
        onClick={() => (depositMissing ? setAsking(true) : confirm())}
      >
        <Check aria-hidden className="size-5" strokeWidth={1.75} />
        {pending ? "جارٍ التأكيد…" : "تأكيد الطلبية"}
      </Button>
      <ConfirmDialog
        open={asking}
        title="العربون لم يكتمل"
        description={`لم يُسجَّل العربون كاملاً لطلبية ${name}. هل تريدين تأكيدها مع ذلك؟`}
        confirmLabel="تأكيد دون عربون"
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </>
  )
}
