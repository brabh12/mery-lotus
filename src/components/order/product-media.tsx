import Image from "next/image"

import { LotusMark } from "@/components/lotus-mark"
import { productImageUrl } from "@/lib/product-image"
import type { CatalogProduct } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

// Her photo, or her marble with the logo mark while there is none.
export function ProductMedia({
  product,
  image,
  sizes,
  eager = false,
  decorative = false,
  className,
}: {
  product: CatalogProduct
  image?: CatalogProduct["images"][number]
  sizes: string
  eager?: boolean
  decorative?: boolean // the product name is already read next to it
  className?: string
}) {
  return (
    <span className={cn("relative block overflow-hidden bg-muted bg-[url(/brand/marble.webp)] bg-cover", className)}>
      {image ? (
        <Image
          src={productImageUrl(image.path)}
          alt={decorative ? "" : image.alt || product.name}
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
