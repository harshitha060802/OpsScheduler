import { useMemo, useState, type DragEvent } from 'react'
import AssignPanel from '../components/AssignPanel'
import { Button, PageHeader, WeekControls } from '../components/ui'
import type { Assignment, Person } from '../data/types'
import { fmtShort, thisWeek, weeksFrom } from '../lib/dates'
import { byId, cellGroups, findConflicts, isActiveIn, TYPE_STYLE } from '../lib/schedule'
import { useStore } from '../store/store'

export default function ProjectBoard() {
  const { state, dispatch, canUndo, canRedo } = useStore()
  const [start, setStart] = useState(thisWeek())
  const [count, setCount] = useState(4)
  const [query, setQuery] = useState('')
  const [assign, setAssign] = useState<{ projectId: string; week: string } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  const weeks = weeksFrom(start, count)
  const people = useMemo(() => byId(state.people), [state.people])
  const projectsById = useMemo(() => byId(state.projects), [state.projects])
  const clashes = useMemo(() => new Set(findConflicts(state, weeks).map((c) => `${c.person.id}|${c.week}`)), [state, weeks])
  const projects = state.projects
    .filter((p) => weeks.some((w) => isActiveIn(p, w)))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
  const q = query.trim().toLowerCase()

  const onDrop = (e: DragEvent, projectId: string, week: string) => {
    e.preventDefault()
    setOver(null)
    const id = e.dataTransfer.getData('text/plain') || dragId
    setDragId(null)
    const a = state.assignments.find((x) => x.id === id)
    if (!a || (a.projectId === projectId && a.week === week)) return
    const name = people.get(a.personId)?.name ?? 'Person'
    dispatch({ type: 'move', id: a.id, projectId, week }, `Moved ${name} to ${projectsById.get(projectId)?.name} (${fmtShort(week)})`)
  }

  const chip = (person: Person, a: Assignment, opts: { lead?: boolean; indent?: boolean }) => {
    const clash = clashes.has(`${person.id}|${a.week}`)
    const match = q && person.name.toLowerCase().includes(q)
    return (
      <div
        key={a.id}
        draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; setDragId(a.id) }}
        onDragEnd={() => { setDragId(null); setOver(null) }}
        title={clash ? `${person.name} is double-booked this week` : 'Drag to move'}
        className={[
          'group flex cursor-grab items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-xs active:cursor-grabbing',
          opts.indent ? 'ml-3.5' : '',
          opts.lead ? 'border-teal-300 bg-teal-50 font-bold text-teal-900' : 'border-line bg-white font-medium',
          clash ? '!border-orange-400 !bg-orange-100 !text-orange-900' : '',
          match ? 'ring-2 ring-mint' : '',
          dragId === a.id ? 'opacity-35' : '',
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
        subtitle="Drag people between weeks and projects. Crews stay together under their lead."
        actions={(
          <>
            <Button onClick={() => dispatch({ type: 'undo' })} disabled={!canUndo}>Undo</Button>
            <Button onClick={() => dispatch({ type: 'redo' })} disabled={!canRedo}>Redo</Button>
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
        <div style={{ minWidth: 220 + count * 200 }}>
          <div className="grid border-b border-line bg-gray-50" style={{ gridTemplateColumns: `220px repeat(${count}, minmax(0, 1fr))` }}>
            <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Project</div>
            {weeks.map((w) => (
              <div key={w} className={`px-2 py-2.5 text-center ${w === thisWeek() ? 'text-brand' : ''}`}>
                <div className="text-sm font-bold uppercase">{fmtShort(w)}</div>
                <div className="text-xs text-muted">{w === thisWeek() ? 'This week' : 'Mon – Fri'}</div>
              </div>
            ))}
          </div>

          {projects.map((p) => (
            <div key={p.id} className="grid border-b border-gray-100 last:border-0" style={{ gridTemplateColumns: `220px repeat(${count}, minmax(0, 1fr))` }}>
              <div className="flex flex-col items-start gap-1.5 px-4 py-3.5">
                <div className="text-[15px] font-bold">{p.name}</div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_STYLE[p.type].tag}`}>{p.type}</span>
                <div className="text-xs text-muted">{p.client}</div>
                <div className="text-xs text-muted">{fmtShort(p.start)} – {fmtShort(p.end)} · needs {p.crewSize}</div>
              </div>
              {weeks.map((w) => {
                if (!isActiveIn(p, w)) return <div key={w} className="m-2 rounded-xl bg-gray-50/70" aria-label="Not scheduled this week" />
                const key = `${p.id}|${w}`
                const groups = cellGroups(state, p.id, w)
                const filled = groups.reduce((n, g) => n + g.members.length + (g.lead ? 1 : 0), 0)
                return (
                  <div key={w} className="p-2">
                    <div
                      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== key) setOver(key) }}
                      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
                      onDrop={(e) => onDrop(e, p.id, w)}
                      className={`flex h-full min-h-36 flex-col gap-1 rounded-xl border-[1.5px] p-2 ${over === key ? 'border-dashed border-brand bg-brand-soft' : 'border-line bg-[#fbfcfd]'}`}
                    >
                      <div className={`mb-0.5 text-right text-[11px] font-semibold ${filled < p.crewSize ? 'text-orange-700' : 'text-muted'}`}>
                        {filled}/{p.crewSize}
                      </div>
                      {groups.map((g, i) => (
                        <div key={g.leadAssignment?.id ?? `loose-${i}`} className="flex flex-col gap-1">
                          {g.lead && g.leadAssignment && chip(g.lead, g.leadAssignment, { lead: true })}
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
      <p className="text-xs text-muted">Tip: on a phone or tablet, use + Assign instead of dragging.</p>

      {assign && <AssignPanel {...assign} onClose={() => setAssign(null)} />}
    </div>
  )
}
