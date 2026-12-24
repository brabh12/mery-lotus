import { ChevronRight } from "lucide-react"
import Link from "next/link"

import { breadcrumbs, JsonLd } from "@/components/store/json-ld"
import { cn } from "@/lib/utils"

// The path to this page, for the reader and for search engines. The last step is the page itself.
export function Breadcrumbs({ steps }: { steps: { name: string; path: string }[] }) {
  return (
    <nav aria-label="مسار الصفحة">
      <ol className="flex flex-wrap items-center text-sm text-muted-foreground">
        {steps.map((step, index) =>
          index < steps.length - 1 ? (
            <li key={step.path} className="flex items-center">
              <Link
                href={step.path}
                className="flex min-h-11 items-center rounded-md pe-1 underline-offset-4 hover:text-foreground hover:underline"
              >
                {step.name}
              </Link>
              <ChevronRight
                aria-hidden
                // On phones the page's name is only in its title: the path ends at its parent.
                className={cn("me-1 size-4 rtl:-scale-x-100", index === steps.length - 2 && "max-md:hidden")}
                strokeWidth={1.75}
              />
            </li>
          ) : (
            <li key={step.path} aria-current="page" className="min-w-0 wrap-anywhere max-md:sr-only">
              {step.name}
            </li>
          )
        )}
      </ol>
      <JsonLd data={breadcrumbs(steps)} />
    </nav>
  )
}
