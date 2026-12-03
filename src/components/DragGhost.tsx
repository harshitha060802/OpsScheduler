import type { DragInfo } from '../lib/useDrag'

/** The floating name that follows the pointer while dragging. */
export default function DragGhost({ drag }: { drag: DragInfo | null }) {
  if (!drag) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-[130%] rotate-[-2deg] rounded-lg border border-brand bg-brand-soft px-3 py-2 text-sm font-semibold text-teal-900 shadow-xl"
      style={{ left: drag.x, top: drag.y }}
    >
      {drag.label}
    </div>
  )
}
