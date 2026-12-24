"use client"

import { primaryButton } from "@/components/order/ui"
import { StoreNotice } from "@/components/store/notice"
import { Button } from "@/components/ui/button"

export default function StoreError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <StoreNotice
      title="تعذّر عرض الصفحة"
      message="نعتذر منكِ، أعيدي المحاولة بعد قليل. القطع التي اخترتِها محفوظة في السلة."
    >
      <Button type="button" className={primaryButton} onClick={() => retry()}>
        إعادة المحاولة
      </Button>
    </StoreNotice>
  )
}
