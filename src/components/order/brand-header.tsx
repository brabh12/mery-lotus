import { LotusMark } from "@/components/lotus-mark"

// Lotus beside the name, so products start high on a small phone.
export function BrandHeader({ shopName }: { shopName: string }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <LotusMark className="size-12" />
      <div className="min-w-0">
        <p className="text-xl font-semibold">
          <bdi>{shopName}</bdi>
        </p>
        <p className="text-sm text-muted-foreground">أعمال يدوية تُحضَّر حسب الطلب</p>
      </div>
    </div>
  )
}
