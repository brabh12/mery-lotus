"use client"

import { useRef, useState } from "react"

import { Photo } from "@/components/store/photo"
import type { CatalogProduct } from "@/lib/rpc-types"
import { cn } from "@/lib/utils"

// Swiped by the browser itself; the script only follows it to number the photos.
export function Gallery({ name, images }: { name: string; images: CatalogProduct["images"] }) {
  const [current, setCurrent] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const many = images.length > 1
  const alt = (index: number) => images[index].alt || (many ? `${name}، صورة ${index + 1}` : name)

  if (!images.length) {
    return <Photo path={null} sizes="100vw" className="aspect-[4/3] w-full md:rounded-xl" />
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <ul
          ref={list}
          tabIndex={many ? 0 : undefined}
          aria-label={`صور ${name}`}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget
            setCurrent(Math.min(images.length - 1, Math.round(Math.abs(scrollLeft) / clientWidth))) // negative in RTL
          }}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:-outline-offset-2 md:rounded-xl"
        >
          {images.map((image, index) => (
            <li key={image.path} className="w-full shrink-0 snap-center">
              <Photo
                path={image.path}
                alt={alt(index)}
                sizes="(min-width: 1168px) 630px, (min-width: 1024px) 56vw, 100vw"
                eager={index === 0}
                className="aspect-[4/5] w-full"
              />
            </li>
          ))}
        </ul>
        {many && (
          <bdi
            dir="ltr"
            aria-hidden
            className="absolute end-3 bottom-3 rounded-full bg-card px-2.5 py-0.5 text-xs font-medium tabular-nums"
          >
            {current + 1}/{images.length}
          </bdi>
        )}
      </div>
      {many && (
        <ul className="hidden flex-wrap gap-2 lg:flex">
          {images.map((image, index) => (
            <li key={image.path}>
              <button
                type="button"
                aria-label={`عرض الصورة ${index + 1}`}
                aria-current={index === current ? "true" : undefined}
                onClick={() =>
                  list.current?.children[index].scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
                }
                className={cn(
                  "block overflow-hidden rounded-lg border-2",
                  index === current ? "border-primary" : "border-transparent hover:border-border"
                )}
              >
                <Photo path={image.path} sizes="64px" className="h-20 w-16" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
