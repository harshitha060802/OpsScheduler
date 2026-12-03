import { useMemo, useState } from 'react'
import AskPanel from '../components/AskPanel'
import ConflictPanel from '../components/ConflictPanel'
import { PageHeader, WeekControls } from '../components/ui'
import type { Person } from '../data/types'
import { fmtShort, thisWeek, weeksFrom } from '../lib/dates'
import { bookingIndex, bookingsOf, byId, crewMembers, findConflicts, TYPE_STYLE } from '../lib/schedule'
import { useStore } from '../store/store'

export default function PeopleView() {
  const { state } = useStore()
  const [start, setStart] = useState(thisWeek())
  const [count, setCount] = useState(4)
  const [query, setQuery] = useState('')

  const weeks = weeksFrom(start, count)
  const idx = useMemo(() => bookingIndex(state), [state])
  const projects = useMemo(() => byId(state.projects), [state.projects])
  const conflicts = useMemo(() => findConflicts(state, weeks), [state, weeks])

  const rows = useMemo(() => {
    const ordered: Person[] = []
    for (const c of state.crews) ordered.push(...crewMembers(state, c.id))
    ordered.push(...state.people.filter((p) => !p.crewId).sort((a, b) => a.name.localeCompare(b.name)))
    return ordered
  }, [state])

  const q = query.trim().toLowerCase()
  const shown = q ? rows.filter((p) => p.name.toLowerCase().includes(q)) : rows
  const freeThisWeek = rows.filter((p) => !bookingsOf(idx, p.id, weeks[0]).length).length

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="People view"
        subtitle={`${rows.length} people · ${freeThisWeek} free the week of ${fmtShort(weeks[0])} · ${conflicts.length} double booking${conflicts.length === 1 ? '' : 's'}`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <WeekControls start={start} count={count} onStart={setStart} onCount={setCount} />
        <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#d9dee3] bg-white px-3">
          <span className="sr-only">Find a person</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#52606d" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person…" className="w-44 text-sm outline-none" />
        </label>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="min-w-0 flex-[3_1_560px] overflow-x-auto rounded-2xl border border-line bg-white">
          <div style={{ minWidth: 180 + count * 130 }}>
            <div className="grid border-b border-line bg-gray-50 text-xs font-semibold uppercase tracking-wide text-muted" style={{ gridTemplateColumns: `190px repeat(${count}, minmax(0, 1fr))` }}>
              <div className="px-4 py-3">Crew</div>
              {weeks.map((w) => <div key={w} className={`px-2 py-3 ${w === thisWeek() ? 'text-brand' : ''}`}>{w === thisWeek() ? 'This week' : `Week of ${fmtShort(w)}`}</div>)}
            </div>
            {shown.map((p) => (
              <div key={p.id} className="grid items-stretch border-b border-gray-100 last:border-0" style={{ gridTemplateColumns: `190px repeat(${count}, minmax(0, 1fr))` }}>
                <div className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    {p.name}
                    {p.role === 'lead' && <span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-bold text-white">Lead</span>}
                  </div>
                  <div className="text-xs text-muted">{p.skills.join(' · ')}</div>
                </div>
                {weeks.map((w) => {
                  const b = bookingsOf(idx, p.id, w)
                  const clash = new Set(b.map((a) => a.projectId)).size > 1
                  return (
                    <div key={w} className="flex flex-col gap-1 p-1.5">
                      {!b.length && <div className="flex min-h-9 items-center rounded-lg border border-dashed border-green-300 px-2.5 text-xs font-semibold text-green-700">Free</div>}
                      {b.map((a) => {
                        const proj = projects.get(a.projectId)
                        if (!proj) return null
                        return (
                          <div
                            key={a.id}
                            className={`min-h-9 truncate rounded-lg border px-2.5 py-2 text-xs font-semibold ${clash ? 'border-orange-400 bg-orange-100 text-orange-900' : TYPE_STYLE[proj.type].chip}`}
                            title={proj.name}
                          >
                            {proj.name}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            ))}
            {!shown.length && <p className="p-8 text-center text-sm text-muted">No one matches “{query}”.</p>}
          </div>
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <AskPanel />
          <section className="flex flex-col gap-3" aria-label="Double bookings">
            <h2 className="font-display text-lg font-bold">Double bookings</h2>
            <ConflictPanel conflicts={conflicts} />
          </section>
        </aside>
      </div>
    </div>
  )
}
