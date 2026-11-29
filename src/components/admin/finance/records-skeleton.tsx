import { PageHeader } from "@/components/admin/page-header"
import { Skeleton } from "@/components/ui/skeleton"

// Shape of a record list: title, total, rows.
export function RecordsSkeleton({ title }: { title: string }) {
  return (
    <div aria-busy="true" className="max-w-2xl">
      <span role="status" className="sr-only">
        جارٍ التحميل…
      </span>
      <PageHeader title={title} back={{ href: "/admin/finance", label: "المالية" }} />
      <div aria-hidden="true">
        <Skeleton className="mb-4 h-24 w-full rounded-2xl" />
        <div className="divide-y rounded-2xl border bg-card">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex flex-col gap-2 p-4">
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
