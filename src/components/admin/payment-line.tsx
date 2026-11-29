import type { ReactNode } from "react"

import { Money } from "@/components/money"
import { formatDate } from "@/lib/format-date"
import { PAYMENT_KINDS, PAYMENT_METHODS } from "@/lib/orders/status"
import type { PaymentKind, PaymentMethod } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

export type PaymentLineData = {
  kind: PaymentKind
  method: PaymentMethod
  amount: number // positive; kind 'refund' means money given back
  received_at: string
  note?: string | null
}

// One payment, wherever it is listed: order, workshop booking or customer page.
export function PaymentLine({ payment, action }: { payment: PaymentLineData; action?: ReactNode }) {
  const refund = payment.kind === "refund"
  return (
    <li className="flex items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className={cn("font-medium", refund && "text-destructive")}>
          {PAYMENT_KINDS[payment.kind]}
          <span className="font-normal text-muted-foreground">
            {" "}
            · <bdi>{PAYMENT_METHODS[payment.method]}</bdi>
          </span>
        </p>
        <p className="text-sm text-muted-foreground">{formatDate(payment.received_at)}</p>
        {payment.note ? <p className="text-sm wrap-anywhere">{payment.note}</p> : null}
      </div>
      <Money
        amount={refund ? -payment.amount : payment.amount}
        className={cn("shrink-0 font-semibold", refund && "text-destructive")}
      />
      {action}
    </li>
  )
}
