import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { buildSeed } from '../data/seed'
import type { Person, Project, ScheduleState } from '../data/types'
import { addDays, mondayOf, thisWeek } from '../lib/dates'

const STORAGE_KEY = 'opsscheduler-demo-v1'

export type NewAssignment = { projectId: string; personId: string; week: string }

export type Action =
  | { type: 'assign'; items: NewAssignment[]; removeIds?: string[] }
  | { type: 'remove'; ids: string[] }
  | { type: 'move'; id: string; projectId: string; week: string }
  | { type: 'moveMany'; ids: string[]; projectId: string; week: string }
  | { type: 'addProject'; project: Project; items?: NewAssignment[] }
  | { type: 'updateProject'; project: Project }
  | { type: 'deleteProject'; id: string }
  | { type: 'addPerson'; person: Person }
  | { type: 'updatePerson'; person: Person }
  | { type: 'removePerson'; id: string }
  | { type: 'movePerson'; id: string; crewId: string | null }
  | { type: 'createCrew'; id: string; leadId: string }
  | { type: 'setLead'; crewId: string; personId: string }
  | { type: 'deleteCrew'; id: string }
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
    case 'moveMany':
      return a.ids.reduce((acc, id) => apply(acc, { type: 'move', id, projectId: a.projectId, week: a.week }), s)
    case 'move': {
      const moving = s.assignments.find((x) => x.id === a.id)
      if (!moving) return s
      const dupe = s.assignments.some(
        (x) => x.id !== a.id && x.personId === moving.personId && x.projectId === a.projectId && x.week === a.week,
      )
      if (dupe) return { ...s, assignments: s.assignments.filter((x) => x.id !== a.id) }
      const moved = { ...s, assignments: s.assignments.map((x) => (x.id === a.id ? { ...x, projectId: a.projectId, week: a.week } : x)) }
      return coverWeek(moved, a.projectId, a.week)
    }
    case 'addProject': {
      const added = (a.items ?? []).map((i) => ({ ...i, id: newId() }))
      return { ...s, projects: [...s.projects, a.project], assignments: [...s.assignments, ...added] }
    }
    case 'updateProject': {
      const p = a.project
      const start = mondayOf(p.start)
      return {
        ...s,
        projects: s.projects.map((x) => (x.id === p.id ? { ...p, start } : x)),
        // Bookings outside the new dates no longer make sense.
        assignments: s.assignments.filter((x) => x.projectId !== p.id || (x.week >= start && x.week <= p.end)),
      }
    }
    case 'deleteProject':
      return { ...s, projects: s.projects.filter((x) => x.id !== a.id), assignments: s.assignments.filter((x) => x.projectId !== a.id) }
    case 'addPerson':
      return withRoles({ ...s, people: [...s.people, a.person] })
    case 'updatePerson': {
      const before = s.people.find((x) => x.id === a.person.id)
      if (!before) return s
      // A lead keeps their own crew; crew changes for leads go through setLead / deleteCrew.
      const leads = s.crews.find((c) => c.leadId === a.person.id)
      const person = leads ? { ...a.person, crewId: leads.id } : a.person
      return withRoles({ ...s, people: s.people.map((x) => (x.id === person.id ? person : x)) })
    }
    case 'removePerson': {
      let crews = s.crews
      let people = s.people.filter((x) => x.id !== a.id)
      const led = s.crews.find((c) => c.leadId === a.id)
      if (led) {
        const next = people.find((x) => x.crewId === led.id)
        crews = next ? crews.map((c) => (c.id === led.id ? { ...c, leadId: next.id } : c)) : crews.filter((c) => c.id !== led.id)
        if (!next) people = people.map((x) => (x.crewId === led.id ? { ...x, crewId: null } : x))
      }
      return withRoles({ ...s, people, crews, assignments: s.assignments.filter((x) => x.personId !== a.id) })
    }
    case 'movePerson': {
      if (s.crews.some((c) => c.leadId === a.id)) return s
      return withRoles({ ...s, people: s.people.map((x) => (x.id === a.id ? { ...x, crewId: a.crewId } : x)) })
    }
    case 'createCrew': {
      if (s.crews.some((c) => c.leadId === a.leadId)) return s
      return withRoles({
        ...s,
        crews: [...s.crews, { id: a.id, leadId: a.leadId }],
        people: s.people.map((x) => (x.id === a.leadId ? { ...x, crewId: a.id } : x)),
      })
    }
    case 'setLead': {
      if (s.crews.some((c) => c.leadId === a.personId && c.id !== a.crewId)) return s
      return withRoles({
        ...s,
        crews: s.crews.map((c) => (c.id === a.crewId ? { ...c, leadId: a.personId } : c)),
        people: s.people.map((x) => (x.id === a.personId ? { ...x, crewId: a.crewId } : x)),
      })
    }
    case 'deleteCrew':
      return withRoles({
        ...s,
        crews: s.crews.filter((c) => c.id !== a.id),
        people: s.people.map((x) => (x.crewId === a.id ? { ...x, crewId: null } : x)),
      })
    default:
      return s
  }
}

/** Stretches a project's dates so they include the given week (used when someone is dropped outside them). */
function coverWeek(s: ScheduleState, projectId: string, week: string): ScheduleState {
  const p = s.projects.find((x) => x.id === projectId)
  if (!p) return s
  const friday = addDays(week, 4)
  const start = week < mondayOf(p.start) ? week : p.start
  const end = friday > p.end ? friday : p.end
  if (start === p.start && end === p.end) return s
  return { ...s, projects: s.projects.map((x) => (x.id === projectId ? { ...x, start, end } : x)) }
}

/** Keeps each person's role in step with who leads a crew. */
function withRoles(s: ScheduleState): ScheduleState {
  const leads = new Set(s.crews.map((c) => c.leadId))
  return {
    ...s,
    people: s.people.map((p) => {
      const role = leads.has(p.id) ? 'lead' : 'member'
      return p.role === role ? p : { ...p, role }
    }),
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
  /** Show a message with no undo button */
  notify: (text: string) => void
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

  const notify = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setToast({ id: Date.now(), text, undoable: false })
    timer.current = window.setTimeout(() => setToast(null), 5000)
  }, [])

  const value = useMemo<StoreValue>(() => ({
    state: h.present,
    dispatch,
    notify,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
    toast,
    dismissToast: () => setToast(null),
  }), [h, dispatch, notify, toast])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore must be used inside StoreProvider')
  return v
}
