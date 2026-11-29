import { cn } from "@/lib/utils"

// The brand's one motif: an open lotus drawn as a single thin line.
// Placeholder until her logo arrives (TODO_CLIENT). Allowed places are listed in docs/DESIGN.md.
export const LOTUS_PATH = [
  "M24 9C28.6 14 30.6 19 30.6 23.8C30.6 29.4 28 33.6 24 36C20 33.6 17.4 29.4 17.4 23.8C17.4 19 19.4 14 24 9Z",
  "M24 36C15.6 35.6 10 28.6 10 17.2C13.6 17.9 16.4 19.6 18.4 22",
  "M24 36C32.4 35.6 38 28.6 38 17.2C34.4 17.9 31.6 19.6 29.6 22",
  "M24 36C16.2 40.6 7.6 37.4 3 28.2C6.4 27 9.4 26.9 12.2 27.6",
  "M24 36C31.8 40.6 40.4 37.4 45 28.2C41.6 27 38.6 26.9 35.8 27.6",
].join("")

export function LotusMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn("size-12 shrink-0 text-rose", className)}
    >
      <path d={LOTUS_PATH} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
