import { PageHeader } from "@/components/admin/page-header"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div aria-busy="true" className="max-w-2xl">
      <span role="status" className="sr-only">
        جارٍ التحميل…
      </span>
      <PageHeader title="الورشة" back={{ href: "/admin/workshops", label: "الورشات" }} />
      <div className="flex flex-col gap-4" aria-hidden="true">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </div>
  )
}
