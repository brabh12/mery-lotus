import { cn } from "@/lib/utils"

// Scenery behind the customer pages: the marble of her card, a lotus spray in each top corner and,
// from lg, a pond in each margin with what she makes. All decoration, all behind the content.
// The files come from scripts/brand/build.mjs.
const pond = "fixed bottom-0 hidden h-[min(72dvh,46rem)] bg-contain bg-bottom bg-no-repeat"
// Beside the 512px column of the forms, from lg; beside the 1120px store only on very wide screens.
const besideForm = `${pond} w-[calc((100vw-35rem)/2)] lg:block [html:has([data-order-form])_&]:bottom-18`
const besideStore = `${pond} w-[calc((100vw-72rem)/2)] min-[1700px]:block`
const spray = "absolute top-0 -z-10 aspect-[12/13] w-26 bg-[url(/brand/corner.svg)] bg-contain bg-no-repeat sm:w-40 lg:w-48"

// Below lg the sprays share the top edge with the page header, so only pages that open with the
// centred logo show them. BrandHeader brings its own.
export function CornerSprays({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none", className)}>
      <div className={`${spray} start-0 rtl:-scale-x-100`} />
      <div className={`${spray} end-0 ltr:-scale-x-100`} />
    </div>
  )
}

export function Backdrop({ store = false }: { store?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none">
      <div className="fixed inset-0 -z-20 bg-[url(/brand/marble.webp)] bg-cover bg-center" />
      <CornerSprays className="hidden lg:block" />
      {/* The files are named per breakpoint, so phones never download them. */}
      <div
        className={cn(
          store ? besideStore : besideForm,
          "start-0 -z-10",
          store ? "min-[1700px]:bg-[url(/brand/scene-candles.svg)]" : "lg:bg-[url(/brand/scene-candles.svg)]"
        )}
      />
      <div
        className={cn(
          store ? besideStore : besideForm,
          "end-0 -z-10",
          store ? "min-[1700px]:bg-[url(/brand/scene-gifts.svg)]" : "lg:bg-[url(/brand/scene-gifts.svg)]"
        )}
      />
    </div>
  )
}

// The same pond under the content where there are no margins to hold it.
export function PondStrip({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "mx-auto aspect-[48/19] w-full max-w-md bg-[url(/brand/pond.svg)] bg-contain bg-center bg-no-repeat lg:hidden",
        className
      )}
    />
  )
}
