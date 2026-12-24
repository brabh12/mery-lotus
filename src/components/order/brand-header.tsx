import Image from "next/image"

import { CornerSprays } from "@/components/backdrop"

// Her logo as on her card. The file is a vector, so it stays sharp on every screen.
export function BrandHeader({ shopName }: { shopName: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <CornerSprays className="lg:hidden" />
      <Image
        src="/brand/logo.svg"
        alt={shopName}
        width={1212}
        height={1036}
        unoptimized
        loading="eager"
        className="h-auto w-34 md:w-44"
      />
      <p className="text-sm text-muted-foreground">أعمال يدوية تُحضَّر حسب الطلب</p>
    </div>
  )
}
