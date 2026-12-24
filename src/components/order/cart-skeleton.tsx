import { Skeleton } from "@/components/ui/skeleton"

export function CartSkeleton() {
  return (
    <div className="flex flex-col divide-y rounded-xl border bg-card px-4" aria-hidden>
      {[0, 1].map((n) => (
        <div key={n} className="flex gap-3 py-4">
          <Skeleton className="h-25 w-20 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-auto h-12 w-36" />
          </div>
        </div>
      ))}
    </div>
  )
}
