"use client"

import { PageError } from "@/components/page-error"

export default function OrderError({ retry }: { error: unknown; retry: () => void }) {
  return <PageError retry={retry} note="طلبيتكِ غير المرسلة محفوظة على هاتفكِ." />
}
