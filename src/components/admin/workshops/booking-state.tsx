import { CircleCheckBig, CircleX, Hourglass, TriangleAlert } from "lucide-react"

import { StateBadge } from "@/components/admin/badge"
import { Money } from "@/components/money"

// Where a booking stands: the same words on the workshop page and the customer page.
export function BookingState({
  cancelled,
  amountDue,
  balance,
  overpaid,
}: {
  cancelled: boolean
  amountDue: number
  balance: number
  overpaid: number
}) {
  if (cancelled) return <StateBadge icon={CircleX}>ملغى</StateBadge>
  if (overpaid > 0) {
    return (
      <StateBadge icon={TriangleAlert} tone="warning">
        دفع زائد
      </StateBadge>
    )
  }
  if (amountDue === 0) return <StateBadge icon={CircleCheckBig}>مجاني</StateBadge>
  if (balance === 0) {
    return (
      <StateBadge icon={CircleCheckBig} tone="success">
        مدفوع
      </StateBadge>
    )
  }
  return (
    <StateBadge icon={Hourglass} tone="warning">
      <span>
        المتبقي <Money amount={balance} />
      </span>
    </StateBadge>
  )
}
