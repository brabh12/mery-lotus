import Image from "next/image"

import { LotusMark } from "@/components/lotus-mark"
import { productImageUrl } from "@/lib/product-image"
import { cn } from "@/lib/utils"

// Her photo, or her marble with the logo mark while there is none. Like ProductMedia of the
// order form, for pages that hold only the path.
export function Photo({
  path,
  alt = "",
  sizes,
  eager = false,
  className,
}: {
  path: string | null
  alt?: string
  sizes: string
  eager?: boolean
  className?: string
}) {
  return (
    <span className={cn("relative block overflow-hidden bg-muted bg-[url(/brand/marble.webp)] bg-cover", className)}>
      {path ? (
        <Image
          src={productImageUrl(path)}
          alt={alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          className="object-cover"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center">
          <LotusMark className="size-2/5 max-h-24 max-w-24 text-rose" />
        </span>
      )}
    </span>
  )
}
