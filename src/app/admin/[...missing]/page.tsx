import { notFound } from "next/navigation"
import { Suspense } from "react"

import { requireAdmin } from "@/lib/auth/admin"

// Any unknown admin address shows the admin "not found" screen inside the shell.
export default function MissingAdminPage() {
  return (
    <Suspense fallback={null}>
      <Missing />
    </Suspense>
  )
}

async function Missing(): Promise<never> {
  await requireAdmin()
  notFound()
}
