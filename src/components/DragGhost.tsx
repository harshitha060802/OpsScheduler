import type { DragInfo, Picked } from '../lib/useDrag'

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

/** Shown while a name is picked up with tap-to-move. */
export function PickBanner({ picked, onCancel, hint }: { picked: Picked | null; onCancel: () => void; hint: string }) {
  if (!picked) return null
  return (
    <div data-pick-banner="" role="status" className="fixed left-1/2 top-4 z-[55] flex max-w-[94vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-brand py-2 pl-4 pr-2 text-sm text-white shadow-xl">
      <span><strong>Moving {picked.label}.</strong> {hint}</span>
      <button onClick={onCancel} className="min-h-9 rounded-lg bg-white/15 px-3 text-[13px] font-semibold hover:bg-white/25">Cancel</button>
    </div>
  )
}
