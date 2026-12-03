/**
 * AI features. Each one tries the real model through /api/ai (a Vercel function that
 * keeps the API key on the server). If that isn't available (local dev, no key, rate
 * limit), it falls back to a rules-based "demo mode" answer so the app always works.
 */
import type { Person, Project, ProjectType, ScheduleState } from '../data/types'
import { PROJECT_TYPES, SKILLS } from '../data/types'
import { addDays, addWeeks, fmtShort, mondayOf, thisWeek, today, toIso, weekRange, weeksFrom } from './dates'
import {
  bookingIndex, bookingsOf, byId, crewMembers, crewName, findConflicts, freePeople, isActiveIn,
  SKILL_FOR_TYPE, typeExperience, utilization, type Conflict,
} from './schedule'

export type AiSource = 'ai' | 'demo'
export interface AiResult<T> { data: T; source: AiSource }

let remoteUnavailable = false

async function remote<T>(task: string, payload: unknown): Promise<T | null> {
  if (remoteUnavailable) return null
  try {
    const r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task, payload }),
    })
    const isJson = r.headers.get('content-type')?.includes('application/json')
    if (!isJson || r.status === 404 || r.status === 503) {
      remoteUnavailable = true
      return null
    }
    if (!r.ok) return null
    const j = (await r.json()) as { data?: T }
    return j.data ?? null
  } catch {
    remoteUnavailable = true
    return null
  }
}

const nameOf = (state: ScheduleState) => {
  const m = byId(state.people)
  return (id: string) => m.get(id)?.name ?? 'Unknown'
}

/** A compact, readable snapshot of the schedule for the model. */
export function scheduleSnapshot(state: ScheduleState, weeks = weeksFrom(thisWeek(), 8)) {
  const idx = bookingIndex(state)
  const name = nameOf(state)
  return {
    today: today(),
    thisWeek: thisWeek(),
    people: state.people.map((p) => ({
      name: p.name, role: p.role, skills: p.skills, crew: p.crewId ? crewName(state, p.crewId) : null,
    })),
    projects: state.projects.map(({ name: n, client, type, start, end, crewSize }) => ({ name: n, client, type, start, end, crewSize })),
    weeks: weeks.map((w) => ({
      week: w,
      label: weekRange(w),
      projects: state.projects.filter((p) => isActiveIn(p, w)).map((p) => ({
        name: p.name,
        needed: p.crewSize,
        people: state.assignments.filter((a) => a.projectId === p.id && a.week === w).map((a) => name(a.personId)),
      })),
      free: freePeople(state, w, idx).map((p) => p.name),
      doubleBooked: findConflicts(state, [w]).map((c) => c.person.name),
    })),
  }
}

/* ---------------------------------------------------------------- Ask the schedule */

export async function askSchedule(question: string, state: ScheduleState): Promise<AiResult<string>> {
  const r = await remote<{ text: string }>('ask', { question, schedule: scheduleSnapshot(state) })
  if (r?.text) return { data: r.text, source: 'ai' }
  return { data: localAsk(question, state), source: 'demo' }
}

const hasWord = (text: string, word: string) =>
  new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)

function pickWeek(q: string): { week: string; label: string } {
  const W = thisWeek()
  if (/next week/i.test(q)) return { week: addWeeks(W, 1), label: `next week (${weekRange(addWeeks(W, 1))})` }
  const inN = q.match(/in (\d+) weeks?/i)
  if (inN) { const w = addWeeks(W, Number(inN[1])); return { week: w, label: `the week of ${fmtShort(w)}` } }
  const d = parseDates(q)[0]
  if (d) { const w = mondayOf(d); return { week: w, label: `the week of ${fmtShort(w)}` } }
  return { week: W, label: `this week (${weekRange(W)})` }
}

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

function localAsk(question: string, state: ScheduleState): string {
  const q = question.trim()
  const idx = bookingIndex(state)
  const projects = byId(state.projects)
  const { week, label } = pickWeek(q)

  if (/double|conflict|clash|overbook/i.test(q)) {
    const cs = findConflicts(state, weeksFrom(thisWeek(), 8))
    if (!cs.length) return 'No double bookings in the next 8 weeks.'
    return `${cs.length} double booking${cs.length > 1 ? 's' : ''} in the next 8 weeks: ` +
      cs.map((c) => `**${c.person.name}** the week of ${fmtShort(c.week)} (${c.assignments.map((a) => projects.get(a.projectId)?.name).join(' + ')})`).join('; ') + '.'
  }

  if (/free|available|open|spare/i.test(q)) {
    const skill = SKILLS.find((s) => hasWord(q, s) || hasWord(q, s.toLowerCase().replace(/ing$/, '')))
    const free = freePeople(state, week, idx)
      .filter((p) => !skill || p.skills.includes(skill))
      .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'lead' ? -1 : 1))
    if (!free.length) return `No one${skill ? ` with ${skill.toLowerCase()} skills` : ''} is free ${label}.`
    return `${free.length} ${free.length === 1 ? 'person is' : 'people are'} free ${label}${skill ? ` with ${skill.toLowerCase()} skills` : ''}: ` +
      list(free.map((p) => `**${p.name}**${p.role === 'lead' ? ' (lead)' : ''}`)) + '.'
  }

  const person = state.people.find((p) => hasWord(q, p.name) || hasWord(q, p.name.split(' ')[0]))
  if (person) {
    const weeks = weeksFrom(thisWeek(), 8)
    const booked = weeks
      .map((w) => ({ w, names: bookingsOf(idx, person.id, w).map((a) => projects.get(a.projectId)?.name ?? '') }))
      .filter((x) => x.names.length)
    if (!booked.length) return `**${person.name}** is free for the next 8 weeks.`
    const freeCount = weeks.length - booked.length
    return `**${person.name}** is booked: ` +
      booked.slice(0, 6).map((x) => `${fmtShort(x.w)}: ${x.names.join(' + ')}`).join(' · ') +
      (freeCount ? `. Free ${freeCount} of the next 8 weeks.` : '.')
  }

  const project = state.projects.find((p) => q.toLowerCase().includes(p.name.toLowerCase()) || hasWord(q, p.name.split(' ')[0]))
  if (project) {
    const w = isActiveIn(project, week) ? week : mondayOf(project.start)
    const on = state.assignments.filter((a) => a.projectId === project.id && a.week === w).map((a) => nameOf(state)(a.personId))
    return `**${project.name}** (${project.client}) runs ${fmtShort(project.start)} – ${fmtShort(project.end)} and needs ${project.crewSize} people a week. ` +
      `The week of ${fmtShort(w)} it has ${on.length}: ${on.length ? list(on) : 'nobody yet'}.`
  }

  if (/busy|utili[sz]/i.test(q)) {
    const u = utilization(state, week, idx)
    return `${label[0].toUpperCase()}${label.slice(1)}, ${u.busy} of ${u.total} people are scheduled (${u.pct}%).`
  }

  return 'Try asking: "Who\'s free next week with electrical skills?", "Where is Marco booked?", "Any double bookings?" or "Who is on Saguaro Solar?"'
}

/* ---------------------------------------------------------------- Weekly summary */

export async function weeklySummary(state: ScheduleState, week = thisWeek()): Promise<AiResult<string>> {
  const r = await remote<{ text: string }>('summary', { week, schedule: scheduleSnapshot(state, weeksFrom(addWeeks(week, -1), 6)) })
  if (r?.text) return { data: r.text, source: 'ai' }
  return { data: localSummary(state, week), source: 'demo' }
}

function localSummary(state: ScheduleState, week: string): string {
  const idx = bookingIndex(state)
  const now = utilization(state, week, idx)
  const prev = utilization(state, addWeeks(week, -1), idx)
  const conflicts = findConflicts(state, weeksFrom(week, 4))
  const active = state.projects.filter((p) => isActiveIn(p, week))
  const short = active
    .map((p) => ({ p, have: state.assignments.filter((a) => a.projectId === p.id && a.week === week).length }))
    .filter((x) => x.have < x.p.crewSize)
  const starting = state.projects.filter((p) => mondayOf(p.start) === week || mondayOf(p.start) === addWeeks(week, 1))
  const ending = state.projects.filter((p) => p.end >= week && p.end < addWeeks(week, 3))

  const headline = conflicts.length
    ? `Busy stretch, ${conflicts.length} clash${conflicts.length > 1 ? 'es' : ''} to fix`
    : short.length ? `${short.length} project${short.length > 1 ? 's' : ''} short on crew` : 'Schedule looks healthy'

  const bullets = [
    `${now.busy} of ${now.total} people are scheduled (${now.pct}%), ${now.pct >= prev.pct ? 'up' : 'down'} from ${prev.pct}% last week.`,
    ...conflicts.slice(0, 2).map((c) => `${c.person.name} is double-booked the week of ${fmtShort(c.week)}.`),
    ...short.slice(0, 2).map((x) => `${x.p.name} has ${x.have} of ${x.p.crewSize} people this week.`),
    ...starting.slice(0, 2).map((p) => `${p.name} starts ${fmtShort(p.start)}.`),
    ...ending.slice(0, 1).map((p) => `${p.name} ends ${fmtShort(p.end)}, freeing up its crew.`),
  ]
  return `${headline}\n${bullets.slice(0, 5).map((b) => `- ${b}`).join('\n')}`
}

/* ---------------------------------------------------------------- Conflict fix */

export interface FixSuggestion {
  conflict: Conflict
  keepProjectId: string
  replaceAssignmentId: string
  replaceProjectId: string
  candidate: Person
  reason: string
}

export async function suggestFix(conflict: Conflict, state: ScheduleState): Promise<AiResult<FixSuggestion> | null> {
  const projects = byId(state.projects)
  // Keep the person on the project they've worked on most; replace them on the other.
  const counts = conflict.assignments.map((a) => ({
    a, n: state.assignments.filter((x) => x.personId === conflict.person.id && x.projectId === a.projectId).length,
  })).sort((x, y) => y.n - x.n)
  const keep = counts[0].a
  const replace = counts[counts.length - 1].a
  const project = projects.get(replace.projectId)
  if (!project) return null

  const skill = SKILL_FOR_TYPE[project.type]
  const free = freePeople(state, conflict.week)
  const withSkill = free.filter((p) => p.skills.includes(skill))
  const pool = (withSkill.length ? withSkill : free).map((p) => ({
    person: p,
    onThisProject: state.assignments.filter((x) => x.personId === p.id && x.projectId === project.id).length,
    typeWeeks: typeExperience(state, p.id, project.type),
  })).sort((a, b) => b.onThisProject - a.onThisProject || b.typeWeeks - a.typeWeeks || a.person.name.localeCompare(b.person.name))
  if (!pool.length) return null

  const base = { conflict, keepProjectId: keep.projectId, replaceAssignmentId: replace.id, replaceProjectId: project.id }
  const candidates = pool.slice(0, 6)
  const r = await remote<{ candidate: string; reason: string }>('fix', {
    doubleBooked: conflict.person.name,
    week: weekRange(conflict.week),
    keepOn: projects.get(keep.projectId)?.name,
    replaceOn: { name: project.name, type: project.type, skillNeeded: skill },
    candidates: candidates.map((c) => ({
      name: c.person.name, skills: c.person.skills, weeksOnThisProject: c.onThisProject, weeksOnSimilarJobs: c.typeWeeks,
    })),
  })
  const picked = r && candidates.find((c) => c.person.name === r.candidate)
  if (picked && r?.reason) return { data: { ...base, candidate: picked.person, reason: r.reason }, source: 'ai' }

  const best = candidates[0]
  const bits = [
    best.onThisProject ? `has already worked ${best.onThisProject} week${best.onThisProject > 1 ? 's' : ''} on ${project.name}` : '',
    best.person.skills.includes(skill) ? `has ${skill.toLowerCase()} skills` : '',
    best.typeWeeks && !best.onThisProject ? `has ${best.typeWeeks} weeks on ${project.type.toLowerCase()} jobs` : '',
  ].filter(Boolean)
  return {
    data: { ...base, candidate: best.person, reason: `${best.person.name} is free that week${bits.length ? ' and ' + list(bits) : ''}.` },
    source: 'demo',
  }
}

/* ---------------------------------------------------------------- Project from text */

export interface ProjectDraft {
  name: string
  client: string
  type: ProjectType
  start: string
  end: string
  crewSize: number
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function parseDates(text: string): string[] {
  const out: { i: number; d: string }[] = []
  const now = new Date()
  const year = (m: number) => (m < now.getMonth() - 2 ? now.getFullYear() + 1 : now.getFullYear())
  for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi)) {
    const mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase())
    out.push({ i: m.index ?? 0, d: toIso(new Date(year(mi), mi, Number(m[2]))) })
  }
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.push({ i: m.index ?? 0, d: `${m[1]}-${m[2]}-${m[3]}` })
  for (const m of text.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g)) {
    const mi = Number(m[1]) - 1
    const y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : year(mi)
    out.push({ i: m.index ?? 0, d: toIso(new Date(y, mi, Number(m[2]))) })
  }
  return out.sort((a, b) => a.i - b.i).map((x) => x.d)
}

const isIso = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

function cleanDraft(d: ProjectDraft): ProjectDraft {
  const start = mondayOf(d.start)
  let end = d.end < start ? addDays(addWeeks(start, 3), 4) : d.end
  if (end === start) end = addDays(start, 4)
  return { ...d, start, end, crewSize: Math.min(20, Math.max(1, Math.round(d.crewSize))) }
}

export async function draftProject(text: string): Promise<AiResult<ProjectDraft>> {
  const r = await remote<Partial<ProjectDraft>>('parse', { text, today: today() })
  if (r && typeof r.name === 'string' && PROJECT_TYPES.includes(r.type as ProjectType) && isIso(r.start) && isIso(r.end) && Number(r.crewSize) > 0) {
    return { data: cleanDraft({ name: r.name, client: String(r.client ?? ''), type: r.type as ProjectType, start: r.start, end: r.end, crewSize: Number(r.crewSize) }), source: 'ai' }
  }
  return { data: localDraft(text), source: 'demo' }
}

function localDraft(text: string): ProjectDraft {
  const t = text.toLowerCase()
  const type: ProjectType = /solar|panel|pv\b/.test(t) ? 'Solar'
    : /roof/.test(t) ? 'Roofing'
      : /electric|wiring|lighting|panel upgrade|fit-?out/.test(t) ? 'Electrical'
        : 'Remodel'
  const clientMatch = text.match(/\bfor\s+((?:[A-Z][\w&'.-]*\s?)+)/)
  const client = clientMatch ? clientMatch[1].trim().replace(/[,.]$/, '') : ''
  const size = text.match(/(\d+)\s*(?:people|person|workers|crew|guys|techs?)/i)
  const dates = parseDates(text)
  const nextMonday = addWeeks(thisWeek(), 1)
  const start = dates[0] ?? nextMonday
  const end = dates[1] ?? addDays(addWeeks(mondayOf(start), 3), 4)
  const label = { Solar: 'Solar Install', Roofing: 'Roof', Remodel: 'Remodel', Electrical: 'Electrical' }[type]
  const lead = text.split(/[,.]/)[0].replace(/\bfor\b.*/i, '').trim()
  const name = client ? `${client} ${label}` : lead.length > 3 && lead.length < 40 ? lead[0].toUpperCase() + lead.slice(1) : `New ${label} Project`
  return cleanDraft({ name, client, type, start, end, crewSize: size ? Number(size[1]) : 4 })
}

/* ---------------------------------------------------------------- Best crew */

export type MemberStatus = { person: Person; status: 'free' | 'here' | 'busy'; where?: string }

export function crewStatus(state: ScheduleState, crewId: string, week: string, projectId: string): MemberStatus[] {
  const idx = bookingIndex(state)
  const projects = byId(state.projects)
  return crewMembers(state, crewId).map((person) => {
    const b = bookingsOf(idx, person.id, week)
    if (b.some((a) => a.projectId === projectId)) return { person, status: 'here' }
    if (b.length) return { person, status: 'busy', where: projects.get(b[0].projectId)?.name }
    return { person, status: 'free' }
  })
}

export interface CrewPick { crewId: string; reason: string }

export async function bestCrew(state: ScheduleState, project: Project, week: string): Promise<AiResult<CrewPick> | null> {
  const skill = SKILL_FOR_TYPE[project.type]
  const scored = state.crews.map((c) => {
    const members = crewStatus(state, c.id, week, project.id)
    const free = members.filter((m) => m.status === 'free')
    const skilled = free.filter((m) => m.person.skills.includes(skill)).length
    const exp = typeExperience(state, c.leadId, project.type)
    return { c, members, free: free.length, skilled, exp, score: free.length * 10 + skilled * 3 + Math.min(exp, 10) }
  }).filter((x) => x.free > 0).sort((a, b) => b.score - a.score)
  if (!scored.length) return null

  const r = await remote<{ crew: string; reason: string }>('bestCrew', {
    project: { name: project.name, type: project.type, skillNeeded: skill, peopleNeeded: project.crewSize },
    week: weekRange(week),
    crews: scored.map((x) => ({
      crew: crewName(state, x.c.id),
      members: x.members.map((m) => ({ name: m.person.name, skills: m.person.skills, status: m.status === 'busy' ? `busy on ${m.where}` : m.status })),
      leadWeeksOnSimilarJobs: x.exp,
    })),
  })
  const pick = r && scored.find((x) => crewName(state, x.c.id) === r.crew)
  if (pick && r?.reason) return { data: { crewId: pick.c.id, reason: r.reason }, source: 'ai' }

  const top = scored[0]
  const total = top.members.length
  const reason = `${top.free === total ? `All ${total}` : `${top.free} of ${total}`} are free that week` +
    (top.skilled ? `, ${top.skilled} with ${skill.toLowerCase()} skills` : '') +
    (top.exp ? `, and the lead has ${top.exp} weeks on ${project.type.toLowerCase()} jobs` : '') +
    (top.free === total ? '. No one has to move.' : '.')
  return { data: { crewId: top.c.id, reason }, source: 'demo' }
}
