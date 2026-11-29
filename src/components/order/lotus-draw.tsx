import { LOTUS_PATH } from "@/components/lotus-mark"

// The success page's one authored moment: the lotus line draws itself once. The global
// reduced-motion rule shows it already drawn.
export function LotusDraw() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={0.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-24 shrink-0 text-rose"
    >
      <style>{`@keyframes ml-lotus-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.ml-lotus-draw{stroke-dasharray:1;animation:ml-lotus-draw 900ms cubic-bezier(.22,1,.36,1) both}`}</style>
      {/* One element per stroke: a dash pattern restarts on every sub-path. */}
      {LOTUS_PATH.split(/(?=M)/).map((stroke) => (
        <path key={stroke} d={stroke} pathLength={1} className="ml-lotus-draw" />
      ))}
    </svg>
  )
}
