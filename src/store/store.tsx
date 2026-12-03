import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { buildSeed } from '../data/seed'
import type { Project, ScheduleState } from '../data/types'
import { thisWeek } from '../lib/dates'

const STORAGE_KEY = 'opsscheduler-demo-v1'

export type NewAssignment = { projectId: string; personId: string; week: string }

export type Action =
  | { type: 'assign'; items: NewAssignment[]; removeIds?: string[] }
  | { type: 'remove'; ids: string[] }
  | { type: 'move'; id: string; projectId: string; week: string }
  | { type: 'addProject'; project: Project; items?: NewAssignment[] }
  | { type: 'reset' }
  | { type: 'undo' }
  | { type: 'redo' }

interface History {
  past: ScheduleState[]
  present: ScheduleState
  future: ScheduleState[]
}

let counter = Date.now()
const newId = () => `a${(counter++).toString(36)}`

function apply(s: ScheduleState, a: Action): ScheduleState {
  switch (a.type) {
    case 'assign': {
      const remove = new Set(a.removeIds ?? [])
      const kept = s.assignments.filter((x) => !remove.has(x.id))
      const exists = new Set(kept.map((x) => `${x.projectId}|${x.personId}|${x.week}`))
      const added = a.items
        .filter((i) => !exists.has(`${i.projectId}|${i.personId}|${i.week}`))
        .map((i) => ({ ...i, id: newId() }))
      return { ...s, assignments: [...kept, ...added] }
    }
    case 'remove': {
      const ids = new Set(a.ids)
      return { ...s, assignments: s.assignments.filter((x) => !ids.has(x.id)) }
    }
    case 'move': {
      const moving = s.assignments.find((x) => x.id === a.id)
      if (!moving) return s
      const dupe = s.assignments.some(
        (x) => x.id !== a.id && x.personId === moving.personId && x.projectId === a.projectId && x.week === a.week,
      )
      if (dupe) return { ...s, assignments: s.assignments.filter((x) => x.id !== a.id) }
      return { ...s, assignments: s.assignments.map((x) => (x.id === a.id ? { ...x, projectId: a.projectId, week: a.week } : x)) }
    }
    case 'addProject': {
      const added = (a.items ?? []).map((i) => ({ ...i, id: newId() }))
      return { ...s, projects: [...s.projects, a.project], assignments: [...s.assignments, ...added] }
    }
    default:
      return s
  }
}

function reducer(h: History, a: Action): History {
  if (a.type === 'undo') {
    if (!h.past.length) return h
    return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
  }
  if (a.type === 'redo') {
    if (!h.future.length) return h
    return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
  }
  if (a.type === 'reset') return { past: [], present: buildSeed(), future: [] }
  const next = apply(h.present, a)
  if (next === h.present) return h
  return { past: [...h.past.slice(-49), h.present], present: next, future: [] }
}

function load(): ScheduleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { savedWeek: string; state: ScheduleState }
      // Demo dates are relative to today, so start fresh each new week.
      if (parsed?.savedWeek === thisWeek() && parsed.state?.people?.length) return parsed.state
    }
  } catch {
    /* storage unavailable: fall back to fresh demo data */
  }
  return buildSeed()
}

interface Toast { id: number; text: string; undoable: boolean }

interface StoreValue {
  state: ScheduleState
  dispatch: (a: Action, toast?: string) => void
  canUndo: boolean
  canRedo: boolean
  toast: Toast | null
  dismissToast: () => void
}

const Ctx = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [h, raw] = useReducer(reducer, undefined, () => ({ past: [], present: load(), future: [] }))
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedWeek: thisWeek(), state: h.present }))
    } catch {
      /* ignore: the demo still works without saving */
    }
  }, [h.present])

  const dispatch = useCallback((a: Action, text?: string) => {
    raw(a)
    if (text) {
      window.clearTimeout(timer.current)
      setToast({ id: Date.now(), text, undoable: a.type !== 'undo' && a.type !== 'redo' && a.type !== 'reset' })
      timer.current = window.setTimeout(() => setToast(null), 6000)
    }
  }, [])

  const value = useMemo<StoreValue>(() => ({
    state: h.present,
    dispatch,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
    toast,
    dismissToast: () => setToast(null),
  }), [h, dispatch, toast])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore must be used inside StoreProvider')
  return v
}
