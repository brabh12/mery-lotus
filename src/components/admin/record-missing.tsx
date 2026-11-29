import Link from "next/link"

import { EmptyState } from "@/components/admin/empty-state"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

// For not-found.tsx of a record page.
export function RecordMissing({
  href,
  label,
  title = "هذا العنصر غير موجود",
  description = "ربما حُذف، أو أن الرابط غير صحيح.",
}: {
  description?: string
  href: string
  label: string
  title?: string
}) {
  return (
    <div className="max-w-2xl">
      <EmptyState
        heading="h1"
        title={title}
        description={description}
        action={
          <Button asChild className={primaryButton}>
            <Link href={href}>{label}</Link>
          </Button>
        }
      />
    </div>
  )
}
