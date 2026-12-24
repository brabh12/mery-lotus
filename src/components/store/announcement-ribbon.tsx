import { X } from "lucide-react"
import Link from "next/link"

import { cn } from "@/lib/utils"

// A cut length of her gift ribbon with a stitch along each edge. The page is RTL only, so the
// swallowtail cut at the reading end is on the physical left; from lg both ends are cut.
const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_100%,0_100%,12px_50%)] lg:[clip-path:polygon(0_0,100%_0,calc(100%-12px)_50%,100%_100%,0_100%,12px_50%)]"

const ribbon = cn(
  "relative flex min-h-14 min-w-0 flex-1 items-center bg-primary py-2 ps-4 pe-7 text-sm font-medium text-primary-foreground lg:min-h-11 lg:max-w-180 lg:justify-center lg:px-9",
  CUT
)

// Pure: no data access, shared with the admin preview. `linked` shows «التفاصيل»; without an
// `href` (the preview) nothing is clickable.
export function RibbonView({
  message,
  linked,
  href,
  onDismiss,
}: {
  message: string
  linked: boolean
  href?: string
  onDismiss?: () => void
}) {
  const content = (
    <>
      <Stitch className="top-1" />
      <Stitch className="bottom-1" />
      <span className="line-clamp-2 text-pretty">
        {message}
        {linked && (
          <>
            {" "}
            <span className="whitespace-nowrap underline">التفاصيل</span>
          </>
        )}
      </span>
    </>
  )

  return (
    <div className={cn("flex items-center lg:justify-center", onDismiss ? "gap-0.5 pe-1" : "pe-4 lg:px-4")}>
      {linked && href ? (
        <Link
          href={href}
          // The cut would clip an outer ring: the focus line runs inside the ribbon.
          className={cn(
            ribbon,
            "transition-colors hover:bg-primary-hover focus-visible:-outline-offset-6 focus-visible:outline-primary-foreground active:bg-primary-active"
          )}
        >
          {content}
        </Link>
      ) : (
        <p className={ribbon}>{content}</p>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إخفاء الإعلان"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-accent focus-visible:-outline-offset-2"
        >
          <X aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  )
}

function Stitch({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn("absolute inset-x-0 border-t border-dashed border-ribbon-thread", className)}
    />
  )
}
