import type { Assignment, Person, Project, ProjectType, ScheduleState, Skill } from '../data/types'
import { mondayOf, weeksBetween } from './dates'

export const projectWeeks = (p: Project) => weeksBetween(p.start, p.end)

export const isActiveIn = (p: Project, week: string) => week >= mondayOf(p.start) && week <= p.end

export const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]))

/** personId|week -> assignments */
export function bookingIndex(state: ScheduleState) {
  const idx = new Map<string, Assignment[]>()
  for (const a of state.assignments) {
    const k = `${a.personId}|${a.week}`
    const list = idx.get(k)
    if (list) list.push(a)
    else idx.set(k, [a])
  }
  return idx
}

export const bookingsOf = (idx: Map<string, Assignment[]>, personId: string, week: string) =>
  idx.get(`${personId}|${week}`) ?? []

export interface Conflict {
  person: Person
  week: string
  assignments: Assignment[]
}

export function findConflicts(state: ScheduleState, weeks?: string[]): Conflict[] {
  const people = byId(state.people)
  const out: Conflict[] = []
  for (const [k, list] of bookingIndex(state)) {
    const projectIds = new Set(list.map((a) => a.projectId))
    if (projectIds.size < 2) continue
    const [personId, week] = k.split('|')
    if (weeks && !weeks.includes(week)) continue
    const person = people.get(personId)
    if (person) out.push({ person, week, assignments: list })
  }
  return out.sort((a, b) => a.week.localeCompare(b.week) || a.person.name.localeCompare(b.person.name))
}

export function freePeople(state: ScheduleState, week: string, idx = bookingIndex(state)) {
  return state.people.filter((p) => bookingsOf(idx, p.id, week).length === 0)
}

export function utilization(state: ScheduleState, week: string, idx = bookingIndex(state)) {
  const busy = state.people.filter((p) => bookingsOf(idx, p.id, week).length > 0).length
  return { busy, total: state.people.length, pct: Math.round((busy / Math.max(1, state.people.length)) * 100) }
}

export const SKILL_FOR_TYPE: Record<ProjectType, Skill> = {
  Solar: 'Solar', Roofing: 'Roofing', Remodel: 'Remodel', Electrical: 'Electrical',
}

export interface CellGroup {
  lead: Person | null
  members: { person: Person; assignment: Assignment }[]
  leadAssignment: Assignment | null
}

/** Groups the people on one project-week into crews (lead on top) plus loose people. */
export function cellGroups(state: ScheduleState, projectId: string, week: string): CellGroup[] {
  const people = byId(state.people)
  const here = state.assignments.filter((a) => a.projectId === projectId && a.week === week)
  const used = new Set<string>()
  const groups: CellGroup[] = []
  for (const crew of state.crews) {
    const leadA = here.find((a) => a.personId === crew.leadId)
    if (!leadA) continue
    used.add(leadA.id)
    const members = here
      .filter((a) => a.id !== leadA.id && people.get(a.personId)?.crewId === crew.id)
      .map((a) => { used.add(a.id); return { person: people.get(a.personId)!, assignment: a } })
    groups.push({ lead: people.get(crew.leadId)!, leadAssignment: leadA, members })
  }
  const loose = here
    .filter((a) => !used.has(a.id) && people.has(a.personId))
    .map((a) => ({ person: people.get(a.personId)!, assignment: a }))
    .sort((a, b) => a.person.name.localeCompare(b.person.name))
  if (loose.length) groups.push({ lead: null, leadAssignment: null, members: loose })
  return groups
}

export const crewMembers = (state: ScheduleState, crewId: string) => {
  const crew = state.crews.find((c) => c.id === crewId)
  if (!crew) return []
  const lead = state.people.find((p) => p.id === crew.leadId)
  const rest = state.people.filter((p) => p.crewId === crewId && p.id !== crew.leadId)
  return lead ? [lead, ...rest] : rest
}

export const crewName = (state: ScheduleState, crewId: string) => {
  const lead = state.people.find((p) => p.id === state.crews.find((c) => c.id === crewId)?.leadId)
  return lead ? `${lead.name}'s crew` : 'Crew'
}

/** How many weeks this person has worked on projects of this type (for "experience" hints). */
export const typeExperience = (state: ScheduleState, personId: string, type: ProjectType) => {
  const projects = byId(state.projects)
  return state.assignments.filter((a) => a.personId === personId && projects.get(a.projectId)?.type === type).length
}

export const TYPE_STYLE: Record<ProjectType, { chip: string; tag: string; bar: string }> = {
  Solar: { chip: 'bg-blue-100 text-blue-900 border-blue-200', tag: 'bg-blue-100 text-blue-800', bar: 'bg-blue-600' },
  Roofing: { chip: 'bg-teal-100 text-teal-900 border-teal-200', tag: 'bg-teal-100 text-teal-800', bar: 'bg-teal-600' },
  Remodel: { chip: 'bg-violet-100 text-violet-900 border-violet-200', tag: 'bg-violet-100 text-violet-800', bar: 'bg-violet-600' },
  Electrical: { chip: 'bg-amber-100 text-amber-900 border-amber-200', tag: 'bg-amber-100 text-amber-900', bar: 'bg-amber-500' },
}
