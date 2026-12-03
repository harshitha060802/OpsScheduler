import { useMemo, useState } from 'react'
import AssignPanel from '../components/AssignPanel'
import { Button, PageHeader, WeekControls } from '../components/ui'
import type { Assignment, Person } from '../data/types'
import { fmtShort, thisWeek, weeksFrom } from '../lib/dates'
import { byId, cellGroups, findConflicts, isActiveIn, TYPE_STYLE } from '../lib/schedule'
import { useStore } from '../store/store'
import DragGhost, { PickBanner } from '../components/DragGhost'
import { useDrag } from '../lib/useDrag'

export default function ProjectBoard() {
  const { state, dispatch, canUndo, canRedo } = useStore()
  const [start, setStart] = useState(thisWeek())
  const [count, setCount] = useState(() => (window.innerWidth < 640 ? 1 : 4))
  const [query, setQuery] = useState('')
  const [assign, setAssign] = useState<{ projectId: string; week: string } | null>(null)

  const weeks = weeksFrom(start, count)
  const nameCol = window.innerWidth < 640 ? 140 : 220
  const people = useMemo(() => byId(state.people), [state.people])
  const projectsById = useMemo(() => byId(state.projects), [state.projects])
  const clashes = useMemo(() => new Set(findConflicts(state, weeks).map((c) => `${c.person.id}|${c.week}`)), [state, weeks])
  const projects = state.projects
    .filter((p) => weeks.some((w) => isActiveIn(p, w)))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
  const q = query.trim().toLowerCase()

  const { drag, handle, picked, cancelPick } = useDrag((id, target) => {
    const { project: projectId, week } = target
    if (!projectId || !week) return
    const a = state.assignments.find((x) => x.id === id)
    if (!a || (a.projectId === projectId && a.week === week)) return
    const name = people.get(a.personId)?.name ?? 'Person'
    const proj = projectsById.get(projectId)
    const extending = proj && !isActiveIn(proj, week) ? ` · ${proj.name} now runs into the week of ${fmtShort(week)}` : ''
    const where = `${proj?.name} (${fmtShort(week)})${extending}`
    // Dragging a lead brings their crew members from the same cell along.
    const group = cellGroups(state, a.projectId, a.week).find((g) => g.leadAssignment?.id === a.id)
    if (group && group.members.length) {
      const ids = [a.id, ...group.members.map((m) => m.assignment.id)]
      dispatch({ type: 'moveMany', ids, projectId, week }, `Moved ${name}'s crew (${ids.length}) to ${where}`)
      return
    }
    dispatch({ type: 'move', id: a.id, projectId, week }, `Moved ${name} to ${where}`)
  })
  const over = drag?.over ?? null

  const draggingGroup = useMemo(() => {
    const id = drag?.id ?? picked?.id
    if (!id) return new Set<string>()
    const a = state.assignments.find((x) => x.id === id)
    if (!a) return new Set<string>()
    const g = cellGroups(state, a.projectId, a.week).find((x) => x.leadAssignment?.id === a.id)
    return new Set([id, ...(g?.members.map((m) => m.assignment.id) ?? [])])
  }, [drag, picked, state])

  const chip = (person: Person, a: Assignment, opts: { lead?: boolean; indent?: boolean; crewSize?: number }) => {
    const clash = clashes.has(`${person.id}|${a.week}`)
    const match = q && person.name.toLowerCase().includes(q)
    return (
      <div
        key={a.id}
        {...handle(a.id, opts.lead && opts.crewSize ? `${person.name} + crew (${opts.crewSize + 1})` : person.name)}
        data-chip=""
        title={clash ? `${person.name} is double-booked this week` : opts.lead ? 'Drag to move this lead and their crew' : 'Drag to move (on a phone: press and hold, then drag)'}
        className={[
          'group flex cursor-grab items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-xs active:cursor-grabbing',
          opts.indent ? 'ml-3.5' : '',
          opts.lead ? 'border-teal-300 bg-teal-50 font-bold text-teal-900' : 'border-line bg-white font-medium',
          clash ? '!border-orange-400 !bg-orange-100 !text-orange-900' : '',
          match ? 'ring-2 ring-mint' : '',
          draggingGroup.has(a.id) && picked?.id !== a.id ? 'opacity-35' : '',
          picked?.id === a.id ? '!border-brand !bg-brand !text-white ring-2 ring-mint' : '',
        ].join(' ')}
      >
        <span className="truncate">{person.name}</span>
        <span className="flex shrink-0 items-center gap-1">
          {clash && <span className="text-[10px] font-bold">2×</span>}
          {opts.lead && <span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-bold text-white">Lead</span>}
          <button
            onClick={() => dispatch({ type: 'remove', ids: [a.id] }, `Removed ${person.name} from ${projectsById.get(a.projectId)?.name} (${fmtShort(a.week)})`)}
            aria-label={`Remove ${person.name}`}
            className="grid h-5 w-5 place-items-center rounded text-gray-400 opacity-0 hover:bg-gray-200 hover:text-ink focus:opacity-100 group-hover:opacity-100"
          >
            ×
          </button>
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Project board"
        subtitle="Drag people between weeks and projects. Drag a lead to move their whole crew."
        actions={(
          <>
            <Button className="!w-11 !px-0" aria-label="Undo" title="Undo" onClick={() => dispatch({ type: 'undo' })} disabled={!canUndo}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
            </Button>
            <Button className="!w-11 !px-0" aria-label="Redo" title="Redo" onClick={() => dispatch({ type: 'redo' })} disabled={!canRedo}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>
            </Button>
          </>
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <WeekControls start={start} count={count} onStart={setStart} onCount={setCount} options={[1, 2, 4, 6]} />
        <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#d9dee3] bg-white px-3">
          <span className="sr-only">Find a person</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#52606d" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person…" className="w-44 text-sm outline-none" />
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <div style={{ minWidth: nameCol + count * 200 }}>
          <div className="grid border-b border-line bg-gray-50" style={{ gridTemplateColumns: `${nameCol}px repeat(${count}, minmax(0, 1fr))` }}>
            <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Project</div>
            {weeks.map((w) => (
              <div key={w} className={`px-2 py-2.5 text-center ${w === thisWeek() ? 'text-brand' : ''}`}>
                <div className="text-sm font-bold uppercase">{fmtShort(w)}</div>
                <div className="text-xs text-muted">{w === thisWeek() ? 'This week' : 'Mon – Fri'}</div>
              </div>
            ))}
          </div>

          {projects.map((p) => (
            <div key={p.id} className="grid border-b border-gray-100 last:border-0" style={{ gridTemplateColumns: `${nameCol}px repeat(${count}, minmax(0, 1fr))` }}>
              <div className="flex flex-col items-start gap-1.5 px-4 py-3.5">
                <div className="text-[15px] font-bold">{p.name}</div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_STYLE[p.type].tag}`}>{p.type}</span>
                <div className="text-xs text-muted">{p.client}</div>
                <div className="text-xs text-muted">{fmtShort(p.start)} – {fmtShort(p.end)} · needs {p.crewSize}</div>
              </div>
              {weeks.map((w) => {
                const key = `${p.id}|${w}`
                if (!isActiveIn(p, w)) {
                  const moving = !!drag || !!picked
                  return (
                    <div key={w} className="p-2">
                      <div
                        data-drop={key}
                        data-project={p.id}
                        data-week={w}
                        aria-label={`${p.name} is not scheduled the week of ${fmtShort(w)}`}
                        className={`flex h-full min-h-36 items-center justify-center rounded-xl border-[1.5px] p-3 text-center text-xs ${
                          over === key ? 'border-dashed border-brand bg-brand-soft font-semibold text-brand'
                            : moving ? 'cursor-pointer border-dashed border-gray-300 bg-white text-muted hover:bg-brand-soft'
                              : 'border-transparent bg-gray-50/70 text-transparent'
                        }`}
                      >
                        {over === key ? `Drop to extend ${p.name} into this week` : 'Outside project dates. Drop here to extend.'}
                      </div>
                    </div>
                  )
                }
                const groups = cellGroups(state, p.id, w)
                const filled = groups.reduce((n, g) => n + g.members.length + (g.lead ? 1 : 0), 0)
                return (
                  <div key={w} className="p-2">
                    <div
                      data-drop={key}
                      data-project={p.id}
                      data-week={w}
                      className={`flex h-full min-h-36 flex-col gap-1 rounded-xl border-[1.5px] p-2 ${over === key ? 'border-dashed border-brand bg-brand-soft' : picked ? 'cursor-pointer border-dashed border-teal-300 bg-white hover:bg-brand-soft' : 'border-line bg-[#fbfcfd]'}`}
                    >
                      <div className={`mb-0.5 text-right text-[11px] font-semibold ${filled < p.crewSize ? 'text-orange-700' : 'text-muted'}`}>
                        {filled}/{p.crewSize}
                      </div>
                      {groups.map((g, i) => (
                        <div key={g.leadAssignment?.id ?? `loose-${i}`} className="flex flex-col gap-1">
                          {g.lead && g.leadAssignment && chip(g.lead, g.leadAssignment, { lead: true, crewSize: g.members.length })}
                          {g.members.map((m) => chip(m.person, m.assignment, { indent: !!g.lead }))}
                        </div>
                      ))}
                      {over === key && <div className="py-1 text-center text-[11px] font-semibold text-brand">Drop here</div>}
                      <button
                        onClick={() => setAssign({ projectId: p.id, week: w })}
                        className="mt-auto min-h-8 rounded-lg border border-dashed border-gray-300 text-xs font-semibold text-brand hover:bg-brand-soft"
                      >
                        + Assign
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          {!projects.length && <p className="p-8 text-center text-sm text-muted">No projects running in these weeks.</p>}
        </div>
      </div>
      <p className="text-xs text-muted">Two ways to move someone: drag their name, or tap the name and then tap the week it should go to. Moving a lead moves their crew.</p>
      <DragGhost drag={drag} />
      <PickBanner picked={picked} onCancel={cancelPick} hint="Tap any week to put them there." />

      {assign && <AssignPanel {...assign} onClose={() => setAssign(null)} />}
    </div>
  )
}
