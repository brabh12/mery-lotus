import { LOTUS_STROKES, LOTUS_VIEW_BOX } from "@/components/lotus-mark"

// The success page's one authored moment: her logo draws itself once. The global
// reduced-motion rule shows it already drawn.
export function LotusDraw() {
  return (
    <svg
      viewBox={LOTUS_VIEW_BOX}
      fill="none"
      stroke="currentColor"
      strokeWidth={13}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="-my-3 size-32 shrink-0 text-brand"
    >
      <style>{`@keyframes ml-lotus-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.ml-lotus-draw{stroke-dasharray:1;animation:ml-lotus-draw 900ms cubic-bezier(.22,1,.36,1) both}`}</style>
      {LOTUS_STROKES.map((stroke) => (
        <path key={stroke} d={stroke} pathLength={1} className="ml-lotus-draw" />
      ))}
    </svg>
  )
}
