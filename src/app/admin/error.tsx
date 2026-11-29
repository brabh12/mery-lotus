"use client"

import { ErrorState } from "@/components/admin/error-state"

export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorState
      title="تعذّر تحميل الصفحة"
      description="تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
      onRetry={retry}
    />
  )
}
