import Link from "next/link"

import type { filledCategories } from "@/lib/store/nav"
import { countProducts } from "@/lib/store/text"
import { cn } from "@/lib/utils"

const COLUMNS = ["", "", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"]

// Each category is a leaf on a lotus stem: down the start edge on phones, across from lg.
export function CategoryStem({ categories }: { categories: ReturnType<typeof filledCategories> }) {
  return (
    <ul className={cn("relative grid gap-y-2 lg:gap-y-4", COLUMNS[categories.length] ?? "lg:grid-cols-3")}>
      <li
        aria-hidden
        role="presentation"
        className="absolute inset-y-0 start-0 w-3 bg-[url(/brand/stem-down.svg)] bg-size-[0.75rem_4rem] bg-repeat-y lg:hidden"
      />
      {categories.map((category) => (
        <li
          key={category.id}
          className="relative ps-1.5 lg:bg-[url(/brand/stem-across.svg)] lg:bg-size-[4rem_0.75rem] lg:bg-center lg:bg-repeat-x lg:px-3"
        >
          <Link
            href={`/category/${category.code}`}
            prefetch
            className="group flex h-16 max-w-80 items-center gap-3 rounded-full bg-[url(/brand/leaf.svg)] bg-size-[100%_100%] ps-9 pe-14 lg:mx-auto lg:h-20 lg:max-w-96 lg:px-12"
          >
            <span className="min-w-0 flex-1 font-semibold leading-snug underline-offset-4 group-hover:underline">
              {category.name}
            </span>
            <span className="shrink-0 text-sm text-secondary-foreground">{countProducts(category.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
