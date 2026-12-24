import type { Metadata } from "next"
import Link from "next/link"

import { StoreNotice } from "@/components/store/notice"
import { primaryButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "الصفحة غير موجودة · Mery's LotuS" }

export default function StoreNotFound() {
  return (
    <StoreNotice title="هذه الصفحة غير موجودة" message="ربما لم يعد هذا المنتج معروضاً، أو كُتب الرابط بشكل غير صحيح.">
      <Button asChild className={primaryButton}>
        <Link href="/shop">كل المنتجات</Link>
      </Button>
    </StoreNotice>
  )
}
