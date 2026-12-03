import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/**
 * Drag and drop that works with a mouse, a pen and a finger.
 * Mouse: press and move. Touch: press and hold for a moment, then drag
 * (a quick swipe still scrolls the page as usual).
 *
 * Drop targets are any element with a `data-drop` attribute; its other
 * data-* attributes are handed to onDrop.
 */
export interface DragInfo {
  id: string
  label: string
  x: number
  y: number
  over: string | null
}

interface Pending {
  id: string
  label: string
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  active: boolean
  timer?: number
}

const HOLD_MS = 300
const MOUSE_SLOP = 5
const TOUCH_SLOP = 10

function targetAt(x: number, y: number) {
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  return el?.closest<HTMLElement>('[data-drop]') ?? null
}

export interface Picked { id: string; label: string }

/**
 * Also supports tap-to-move, which works everywhere (mouse, touch, embedded previews):
 * tap a name to pick it up, then tap any drop target to put it there.
 */
export function useDrag(onDrop: (id: string, target: DOMStringMap) => void) {
  const [drag, setDrag] = useState<DragInfo | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const pickedRef = useRef<Picked | null>(null)
  useEffect(() => { pickedRef.current = picked })
  const pending = useRef<Pending | null>(null)
  const dropRef = useRef(onDrop)
  useEffect(() => { dropRef.current = onDrop })

  const end = useCallback(() => {
    const p = pending.current
    if (p?.timer) window.clearTimeout(p.timer)
    pending.current = null
    document.body.style.userSelect = ''
    setDrag(null)
  }, [])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = pending.current
      if (!p || e.pointerId !== p.pointerId) return
      const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY)
      if (!p.active) {
        if (p.touch) {
          if (dist > TOUCH_SLOP) end() // moved before the hold finished: it's a scroll
          return
        }
        if (dist < MOUSE_SLOP) return
        p.active = true
        document.body.style.userSelect = 'none'
      }
      const t = targetAt(e.clientX, e.clientY)
      setDrag({ id: p.id, label: p.label, x: e.clientX, y: e.clientY, over: t?.dataset.drop ?? null })
    }
    const up = (e: PointerEvent) => {
      const p = pending.current
      if (!p) {
        // Tap-to-move: a name is picked up and this tap lands on a drop target.
        const held = pickedRef.current
        if (!held || (e.target as HTMLElement).closest('button, a, input, select, [data-pick-banner]')) return
        const t = targetAt(e.clientX, e.clientY)
        if (t) {
          dropRef.current(held.id, t.dataset)
          setPicked(null)
        }
        return
      }
      if (e.pointerId !== p.pointerId) return
      if (p.active) {
        const t = targetAt(e.clientX, e.clientY)
        if (t) dropRef.current(p.id, t.dataset)
        setPicked(null)
      } else if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < TOUCH_SLOP) {
        const held = pickedRef.current
        if (held && held.id !== p.id) {
          // Something is already picked up: tapping another name drops it into that name's spot.
          const t = targetAt(e.clientX, e.clientY)
          if (t) dropRef.current(held.id, t.dataset)
          setPicked(null)
        } else {
          // A plain tap or click on a name: pick it up, or put it back down.
          setPicked(held ? null : { id: p.id, label: p.label })
        }
      }
      end()
    }
    const cancel = (e: PointerEvent) => {
      if (pending.current && e.pointerId === pending.current.pointerId) end()
    }
    // While a touch drag is active, stop the page from scrolling under the finger.
    const touchMove = (e: TouchEvent) => { if (pending.current?.active) e.preventDefault() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { end(); setPicked(null) } }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key)
    document.addEventListener('touchmove', touchMove, { passive: false })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', key)
      document.removeEventListener('touchmove', touchMove)
    }
  }, [end])

  /** Spread onto anything that can be dragged. */
  const handle = useCallback((id: string, label: string) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return
      if ((e.target as HTMLElement).closest('button, a, input, select')) return
      const touch = e.pointerType !== 'mouse'
      const p: Pending = { id, label, pointerId: e.pointerId, touch, startX: e.clientX, startY: e.clientY, active: false }
      pending.current = p
      if (touch) {
        p.timer = window.setTimeout(() => {
          if (pending.current !== p) return
          p.active = true
          try { navigator.vibrate?.(15) } catch { /* not supported */ }
          setDrag({ id, label, x: p.startX, y: p.startY, over: targetAt(p.startX, p.startY)?.dataset.drop ?? null })
        }, HOLD_MS)
      }
    },
    onContextMenu: (e: { preventDefault: () => void }) => { if (pending.current) e.preventDefault() },
    style: { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' } as const,
  }), [])

  const cancelPick = useCallback(() => setPicked(null), [])

  return { drag, handle, picked, cancelPick }
}
