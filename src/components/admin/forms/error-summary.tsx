"use client"

import { CircleAlert } from "lucide-react"
import { useEffect, useRef } from "react"

export type FormProblem = { path: string; label: string; message: string }

// Turns react-hook-form's nested errors into a flat list with dotted paths.
export function listErrors(errors: unknown, path = ""): { path: string; message: string }[] {
  if (!errors || typeof errors !== "object") return []
  const node = errors as Record<string, unknown>
  const own = typeof node.message === "string" ? [{ path, message: node.message }] : []
  const nested = Object.entries(node)
    .filter(([key]) => !["message", "type", "ref", "types"].includes(key))
    .flatMap(([key, value]) =>
      listErrors(value, key === "root" ? path : path ? `${path}.${key}` : key)
    )
  return [...own, ...nested]
}

// Shown at the top of a long form after a refused save: takes focus and links to each field.
export function ErrorSummary({
  problems,
  attempt,
  onPick,
}: {
  problems: FormProblem[]
  attempt: number // grows on each refused save
  onPick: (path: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (attempt > 0) ref.current?.focus()
  }, [attempt])

  if (attempt === 0 || problems.length === 0) return null

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive-soft-foreground"
    >
      <p className="flex items-center gap-2 font-medium">
        <CircleAlert className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
        لم يتم الحفظ. صحّحي ما يلي:
      </p>
      <ul>
        {problems.map((problem) => (
          <li key={problem.path}>
            <button
              type="button"
              className="min-h-11 w-full text-start underline underline-offset-4"
              onClick={() => onPick(problem.path)}
            >
              {problem.label}: {problem.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
