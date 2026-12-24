"use client"

import { useId, useSyncExternalStore } from "react"

import { RibbonView } from "@/components/store/announcement-ribbon"
import { InlineScript } from "@/components/store/inline-script"
import type { PublicAnnouncement } from "@/lib/rpc-types"

const KEY = "ml.announcements.hidden"

function hiddenIds(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(value) ? value : []
  } catch {
    return [] // storage blocked or corrupt
  }
}

const running = (items: PublicAnnouncement[], now: number) =>
  items.filter((a) => Date.parse(a.starts_at) <= now && (!a.ends_at || Date.parse(a.ends_at) > now))

// Chosen once per page load, so nothing appears or changes in the middle of a visit.
const chosen = new WeakMap<PublicAnnouncement[], string | null>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

function choose(items: PublicAnnouncement[]): string | null {
  if (!chosen.has(items)) {
    const hidden = hiddenIds()
    chosen.set(items, running(items, Date.now()).find((a) => !hidden.includes(a.id))?.id ?? null)
  }
  return chosen.get(items) ?? null
}

// The page is cached and cannot know the visitor's clock or what she dismissed. Every candidate
// is in the HTML, and this script, run while the page is parsed, shows the right one before the
// first paint. Same rule as choose(): the first (newest) that is running and not dismissed.
const script = (id: string) =>
  `{let h=[];try{h=JSON.parse(localStorage.getItem("${KEY}")||"[]")}catch{}let n=Date.now(),d=0;for(const e of document.getElementById("${id}").children){const s=e.dataset;e.hidden=!!d||h.includes(s.id)||Date.parse(s.from)>n||!!s.to&&Date.parse(s.to)<=n;if(!e.hidden)d=1}}`

export function Announcements({
  items, // newest first
  initial, // running when the page was cached: shown without scripts
  links,
}: {
  items: PublicAnnouncement[]
  initial: string | null
  links: boolean
}) {
  const id = useId()
  const shown = useSyncExternalStore(
    subscribe,
    () => choose(items),
    () => initial
  )

  function dismiss() {
    try {
      // Only what the site still sends: old ids would pile up otherwise.
      const known = hiddenIds().filter((hidden) => items.some((a) => a.id === hidden))
      const active = running(items, Date.now()).map((a) => a.id)
      localStorage.setItem(KEY, JSON.stringify([...new Set([...known, ...active, shown])]))
    } catch {
      // Storage blocked: hidden for this visit only.
    }
    chosen.set(items, null)
    listeners.forEach((listener) => listener())
  }

  return (
    <>
      <div id={id}>
        {items.map((item) => (
          <div
            key={item.id}
            role="region"
            aria-label="إعلان"
            data-id={item.id}
            data-from={item.starts_at}
            data-to={item.ends_at ?? undefined}
            hidden={item.id !== shown}
            suppressHydrationWarning
          >
            <RibbonView
              message={item.message}
              linked={links && item.href !== null}
              href={item.href ?? undefined}
              onDismiss={dismiss}
            />
          </div>
        ))}
      </div>
      <InlineScript html={script(id)} />
    </>
  )
}
