import { useEffect, useMemo, useState } from 'react'
import { bestCrew, crewStatus, type AiResult, type CrewPick } from '../lib/ai'
import { fmtShort, weekRange } from '../lib/dates'
import { bookingIndex, bookingsOf, byId, crewName, SKILL_FOR_TYPE } from '../lib/schedule'
import { useStore } from '../store/store'
import { Button, CloseIcon, RichText, SourceBadge, SparkIcon, Spinner } from './ui'

interface Props {
  projectId: string
  week: string
  onClose: () => void
}

export default function AssignPanel({ projectId, week, onClose }: Props) {
  const { state, dispatch } = useStore()
  const project = state.projects.find((p) => p.id === projectId)
  const [tab, setTab] = useState<'person' | 'crew'>('person')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [crewId, setCrewId] = useState<string | null>(null)
  const [moveBusy, setMoveBusy] = useState(false)
  const [ai, setAi] = useState<AiResult<CrewPick> | null | 'loading'>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const idx = useMemo(() => bookingIndex(state), [state])
  const projects = useMemo(() => byId(state.projects), [state.projects])
  const here = state.assignments.filter((a) => a.projectId === projectId && a.week === week)
  const open = project ? Math.max(0, project.crewSize - here.length) : 0
  const skill = project ? SKILL_FOR_TYPE[project.type] : 'Solar'

  if (!project) return null

  const people = state.people
    .filter((p) => !here.some((a) => a.personId === p.id))
    .filter((p) => !query || p.name.toLowerCase().includes(query.toLowerCase()))
    .map((p) => {
      const b = bookingsOf(idx, p.id, week)
      return { p, busy: b, where: b.map((a) => projects.get(a.projectId)?.name).join(', '), hasSkill: p.skills.includes(skill) }
    })
    .sort((a, b) => Number(a.busy.length > 0) - Number(b.busy.length > 0) || Number(b.hasSkill) - Number(a.hasSkill) || a.p.name.localeCompare(b.p.name))

  const openTab = (t: 'person' | 'crew') => {
    setTab(t)
    if (t !== 'crew' || ai !== null) return
    setAi('loading')
    bestCrew(state, project, week).then((r) => {
      setAi(r)
      if (r) setCrewId((c) => c ?? r.data.crewId)
    })
  }

  const toggle = (id: string) => setPicked((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  const label = `${project.name} (${fmtShort(week)})`

  const assignPeople = () => {
    const chosen = people.filter((x) => picked.has(x.p.id))
    const removeIds = chosen.flatMap((x) => x.busy.map((a) => a.id))
    dispatch(
      { type: 'assign', items: chosen.map((x) => ({ projectId, personId: x.p.id, week })), removeIds },
      `Assigned ${chosen.length} ${chosen.length === 1 ? 'person' : 'people'} to ${label}`,
    )
    onClose()
  }

  const crewRows = state.crews.map((c) => ({ c, members: crewStatus(state, c.id, week, projectId) }))
  const chosenCrew = crewRows.find((r) => r.c.id === crewId)
  const crewToAdd = chosenCrew?.members.filter((m) => m.status === 'free' || (moveBusy && m.status === 'busy')) ?? []

  const assignCrew = () => {
    if (!chosenCrew) return
    const removeIds = crewToAdd.filter((m) => m.status === 'busy').flatMap((m) => bookingsOf(idx, m.person.id, week).map((a) => a.id))
    dispatch(
      { type: 'assign', items: crewToAdd.map((m) => ({ projectId, personId: m.person.id, week })), removeIds },
      `Assigned ${crewName(state, chosenCrew.c.id)} (${crewToAdd.length}) to ${label}`,
    )
    onClose()
  }

  const busyPicked = people.filter((x) => picked.has(x.p.id) && x.busy.length)

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={`Assign to ${project.name}`} className="flex h-full w-full max-w-[480px] flex-col gap-4 overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] font-bold">Assign to {project.name}</h2>
            <p className="mt-1 text-sm text-muted">Week of {weekRange(week)} · {here.length} of {project.crewSize} filled{open ? ` · ${open} open` : ''}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-gray-100"><CloseIcon /></button>
        </div>

        <div role="tablist" className="grid grid-cols-2 rounded-xl bg-gray-100 p-1">
          {(['person', 'crew'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => openTab(t)}
              className={`min-h-10 rounded-[9px] text-sm font-semibold ${tab === t ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}
            >
              {t === 'person' ? 'People' : 'Whole crew'}
            </button>
          ))}
        </div>

        {tab === 'person' ? (
          <>
            <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#d9dee3] px-3">
              <span className="sr-only">Search names</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#52606d" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names" className="min-w-0 flex-1 text-sm outline-none" />
            </label>
            <p className="-mt-2 text-xs text-muted">Free people with {skill.toLowerCase()} skills are listed first.</p>
            <ul className="flex flex-col divide-y divide-gray-100 rounded-xl border border-line">
              {people.map(({ p, busy, where, hasSkill }) => (
                <li key={p.id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50">
                    <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-[#0f766e]" />
                    <span className="flex-1 text-sm">
                      <span className="font-medium">{p.name}</span>
                      {p.role === 'lead' && <span className="ml-2 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">Lead</span>}
                      <span className="block text-xs text-muted">{p.skills.join(', ')}{hasSkill ? '' : ''}</span>
                    </span>
                    {busy.length
                      ? <span className="text-right text-xs font-semibold text-orange-700">On {where}</span>
                      : <span className="flex items-center gap-1.5 text-xs font-semibold text-green-700"><span className="h-2 w-2 rounded-full bg-green-600" />Free</span>}
                  </label>
                </li>
              ))}
              {!people.length && <li className="p-4 text-sm text-muted">No one matches “{query}”.</li>}
            </ul>
            {busyPicked.length > 0 && (
              <p className="rounded-lg bg-orange-50 p-3 text-xs leading-relaxed text-orange-900">
                {busyPicked.map((x) => `${x.p.name} will be moved off ${x.where}`).join('. ')}. Their old spot is cleared for you.
              </p>
            )}
            <Button variant="primary" className="mt-auto min-h-12" disabled={!picked.size} onClick={assignPeople}>
              {picked.size ? `Assign ${picked.size} ${picked.size === 1 ? 'person' : 'people'}` : 'Pick one or more people'}
            </Button>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-ink p-4 text-sm leading-relaxed text-gray-200">
              <div className="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-mint">
                <SparkIcon className="h-4 w-4" /> Best match
                {ai && ai !== 'loading' && <SourceBadge source={ai.source} />}
              </div>
              {ai === 'loading' && <span className="flex items-center gap-2"><Spinner /> Comparing crews…</span>}
              {ai && ai !== 'loading' && <p><strong className="text-white">{crewName(state, ai.data.crewId)}.</strong> <RichText text={ai.data.reason} /></p>}
              {ai === null && <p>Every crew is fully booked that week.</p>}
            </div>

            <div className="flex flex-col gap-3">
              {crewRows.map(({ c, members }) => {
                const selected = crewId === c.id
                return (
                  <button
                    key={c.id}
                    onClick={() => setCrewId(c.id)}
                    aria-pressed={selected}
                    className={`flex flex-col gap-2 rounded-xl border-2 p-3.5 text-left ${selected ? 'border-brand bg-brand-soft' : 'border-line bg-white hover:border-gray-300'}`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">Lead</span>
                        <span className="text-[15px] font-bold">{crewName(state, c.id)}</span>
                      </span>
                      <span className="text-xs text-muted">{members.length} people</span>
                    </span>
                    {members.map((m) => (
                      <span key={m.person.id} className="flex w-full justify-between gap-2 text-[13px]">
                        <span className="font-medium">{m.person.name}</span>
                        <span className={`font-semibold ${m.status === 'free' ? 'text-green-700' : m.status === 'here' ? 'text-brand' : 'text-orange-700'}`}>
                          {m.status === 'free' ? 'Free' : m.status === 'here' ? 'Already here' : `On ${m.where}`}
                        </span>
                      </span>
                    ))}
                  </button>
                )
              })}
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={moveBusy} onChange={(e) => setMoveBusy(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0f766e]" />
              <span>Also move crew members who are booked elsewhere that week <span className="text-muted">(their old spot is cleared)</span></span>
            </label>
            <Button variant="primary" className="mt-auto min-h-12" disabled={!crewToAdd.length} onClick={assignCrew}>
              {chosenCrew ? (crewToAdd.length ? `Assign ${crewName(state, chosenCrew.c.id)} (${crewToAdd.length})` : 'No one in this crew is free') : 'Pick a crew'}
            </Button>
          </>
        )}
      </aside>
    </div>
  )
}
