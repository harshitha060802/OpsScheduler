import { useMemo, useState } from 'react'
import { Button, inputClass, Modal, PageHeader } from '../components/ui'
import { SKILLS, type Person, type Skill } from '../data/types'
import { thisWeek, weeksFrom } from '../lib/dates'
import { bookingIndex, bookingsOf, crewMembers, crewName } from '../lib/schedule'
import DragGhost, { PickBanner } from '../components/DragGhost'
import { useDrag } from '../lib/useDrag'
import { useStore } from '../store/store'

type Editing = { mode: 'add'; crewId: string | null } | { mode: 'edit'; person: Person }

export default function Crews() {
  const { state, dispatch, notify } = useStore()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Editing | null>(null)
  const [newCrew, setNewCrew] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const idx = useMemo(() => bookingIndex(state), [state])
  const next4 = weeksFrom(thisWeek(), 4)
  const busyPct = (people: Person[]) => {
    if (!people.length) return 0
    const booked = people.reduce((n, p) => n + next4.filter((w) => bookingsOf(idx, p.id, w).length).length, 0)
    return Math.round((booked / (people.length * next4.length)) * 100)
  }

  const { drag, handle, picked, cancelPick } = useDrag((id, target) => {
    if (target.crew === undefined) return
    const person = state.people.find((p) => p.id === id)
    if (!person) return
    const to = target.crew || null
    if (person.crewId === to) return
    if (state.crews.some((c) => c.leadId === id)) {
      notify(`${person.name} leads a crew. Make someone else the lead first.`)
      return
    }
    dispatch({ type: 'movePerson', id, crewId: to }, to ? `Moved ${person.name} to ${crewName(state, to)}` : `${person.name} is no longer in a crew`)
  })

  const q = query.trim().toLowerCase()
  const match = (p: Person) => !q || p.name.toLowerCase().includes(q) || p.skills.some((s) => s.toLowerCase().includes(q))
  const loose = state.people.filter((p) => !p.crewId).sort((a, b) => a.name.localeCompare(b.name))

  const personRow = (p: Person, lead: boolean) => {
    const busyWeeks = next4.filter((w) => bookingsOf(idx, p.id, w).length).length
    return (
      <li
        key={p.id}
        {...(lead ? {} : handle(p.id, p.name))}
        className={[
          'flex items-center gap-2 rounded-lg border px-2.5 py-2',
          lead ? 'border-teal-300 bg-teal-50' : 'cursor-grab border-line bg-white active:cursor-grabbing',
          drag?.id === p.id ? 'opacity-35' : '',
          picked?.id === p.id ? '!border-brand ring-2 ring-mint' : '',
          q && !match(p) ? 'opacity-40' : '',
          q && match(p) ? 'ring-2 ring-mint' : '',
        ].join(' ')}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="truncate">{p.name}</span>
            {lead && <span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-bold text-white">Lead</span>}
          </div>
          <div className="truncate text-xs text-muted">{p.skills.join(' · ') || 'No skills yet'}</div>
        </div>
        <span className="shrink-0 text-[11px] text-muted" title="Weeks booked out of the next 4">{busyWeeks}/4 wk</span>
        <button onClick={() => setEditing({ mode: 'edit', person: p })} aria-label={`Edit ${p.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-gray-100 hover:text-ink">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg>
        </button>
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Crews"
        subtitle={`${state.crews.length} crews · ${state.people.length} people · ${loose.length} not in a crew`}
        actions={(
          <>
            <Button onClick={() => setEditing({ mode: 'add', crewId: null })}>+ Add person</Button>
            <Button variant="primary" onClick={() => setNewCrew(true)}>+ New crew</Button>
          </>
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#d9dee3] bg-white px-3">
          <span className="sr-only">Find a person or skill</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#52606d" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person or skill…" className="w-52 text-sm outline-none" />
        </label>
        <p className="text-xs text-muted">Drag a name to another crew, or tap a name and then tap the crew.</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] items-start gap-4">
        {state.crews.map((c) => {
          const members = crewMembers(state, c.id)
          const lead = members.find((m) => m.id === c.leadId)
          const rest = members.filter((m) => m.id !== c.leadId)
          const pct = busyPct(members)
          const key = `crew:${c.id}`
          return (
            <section
              key={c.id}
              data-drop={key}
              data-crew={c.id}
              aria-label={crewName(state, c.id)}
              className={`flex flex-col gap-3 rounded-2xl border-2 bg-white p-4 ${drag?.over === key ? 'border-dashed border-brand bg-brand-soft' : picked ? 'cursor-pointer border-dashed border-teal-300 hover:bg-brand-soft' : 'border-line'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">{crewName(state, c.id)}</h2>
                  <p className="text-xs text-muted">{members.length} {members.length === 1 ? 'person' : 'people'}</p>
                </div>
                <div className="w-28 text-right">
                  <div className="text-xs text-muted">Busy, next 4 wk</div>
                  <div className="mt-1 h-2 overflow-hidden rounded bg-gray-100"><div className={`h-2 rounded ${pct >= 90 ? 'bg-orange-600' : 'bg-brand'}`} style={{ width: `${pct}%` }} /></div>
                  <div className="mt-0.5 text-xs font-semibold">{pct}%</div>
                </div>
              </div>

              <ul className="flex flex-col gap-1.5">
                {lead && personRow(lead, true)}
                {rest.map((m) => personRow(m, false))}
                {drag?.over === key && <li className="py-1 text-center text-xs font-semibold text-brand">Drop to add to this crew</li>}
              </ul>

              <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                <label className="flex min-w-0 basis-full items-center gap-2 text-xs font-semibold text-muted">
                  Lead
                  <select
                    value={c.leadId}
                    onChange={(e) => {
                      const p = state.people.find((x) => x.id === e.target.value)
                      dispatch({ type: 'setLead', crewId: c.id, personId: e.target.value }, `${p?.name} now leads this crew`)
                    }}
                    className="min-h-9 min-w-0 flex-1 rounded-lg border border-[#d9dee3] px-2 text-sm font-medium text-ink"
                  >
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
                <Button className="!min-h-9 flex-1 text-xs" onClick={() => setEditing({ mode: 'add', crewId: c.id })}>+ Add person</Button>
                {confirmDelete === c.id ? (
                  <span className="flex w-full items-center justify-end gap-2 text-xs">
                    <span className="text-muted">Delete crew? People stay, just without a crew.</span>
                    <Button className="!min-h-9 text-xs" onClick={() => setConfirmDelete(null)}>Keep</Button>
                    <Button variant="dark" className="!min-h-9 !bg-red-700 text-xs" onClick={() => { setConfirmDelete(null); dispatch({ type: 'deleteCrew', id: c.id }, `Deleted ${crewName(state, c.id)}`) }}>Delete</Button>
                  </span>
                ) : (
                  <Button className="!min-h-9 flex-1 text-xs !text-red-700" onClick={() => setConfirmDelete(c.id)}>Delete crew</Button>
                )}
              </div>
            </section>
          )
        })}

        <section
          data-drop="crew:none"
          data-crew=""
          aria-label="Not in a crew"
          className={`flex flex-col gap-3 rounded-2xl border-2 border-dashed p-4 ${drag?.over === 'crew:none' ? 'border-brand bg-brand-soft' : 'border-gray-300 bg-gray-50'}`}
        >
          <div>
            <h2 className="font-display text-lg font-bold">Not in a crew</h2>
            <p className="text-xs text-muted">Floaters and new hires. Drag them into a crew, or make one a lead with + New crew.</p>
          </div>
          <ul className="flex flex-col gap-1.5">
            {loose.map((p) => personRow(p, false))}
            {!loose.length && <li className="text-sm text-muted">Everyone is in a crew.</li>}
          </ul>
        </section>
      </div>

      <DragGhost drag={drag} />
      <PickBanner picked={picked} onCancel={cancelPick} hint="Tap a crew to move them there." />
      {editing && <PersonDialog editing={editing} onClose={() => setEditing(null)} />}
      {newCrew && <NewCrewDialog onClose={() => setNewCrew(false)} />}
    </div>
  )
}

function PersonDialog({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { state, dispatch } = useStore()
  const existing = editing.mode === 'edit' ? editing.person : null
  const [name, setName] = useState(existing?.name ?? '')
  const [skills, setSkills] = useState<Skill[]>(existing?.skills ?? [])
  const [crewId, setCrewId] = useState<string | null>(existing ? existing.crewId : editing.mode === 'add' ? editing.crewId : null)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const isLead = !!existing && state.crews.some((c) => c.leadId === existing.id)
  const future = existing ? state.assignments.filter((a) => a.personId === existing.id && a.week >= thisWeek()) : []
  const futureProjects = [...new Set(future.map((a) => state.projects.find((p) => p.id === a.projectId)?.name))].filter(Boolean)

  const toggle = (s: Skill) => setSkills((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]))

  const save = () => {
    const clean = name.trim()
    if (!clean) return
    if (existing) {
      dispatch({ type: 'updatePerson', person: { ...existing, name: clean, skills, crewId } }, `Saved ${clean}`)
    } else {
      const person: Person = { id: `per-${Date.now().toString(36)}`, name: clean, role: 'member', skills, crewId }
      dispatch({ type: 'addPerson', person }, `Added ${clean}${crewId ? ` to ${crewName(state, crewId)}` : ''}`)
    }
    onClose()
  }

  const remove = () => {
    if (!existing) return
    dispatch({ type: 'removePerson', id: existing.id }, `Removed ${existing.name}${future.length ? ` and ${future.length} upcoming booking${future.length > 1 ? 's' : ''}` : ''}`)
    onClose()
  }

  return (
    <Modal
      title={existing ? `Edit ${existing.name}` : 'Add a person'}
      onClose={onClose}
      footer={(
        <>
          {existing && !confirmRemove && <Button className="mr-auto !text-red-700" onClick={() => setConfirmRemove(true)}>Remove</Button>}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!name.trim()}>{existing ? 'Save' : 'Add person'}</Button>
        </>
      )}
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Name
        <input autoFocus className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[13px] font-semibold text-muted">Skills</legend>
        <div className="flex flex-wrap gap-2">
          {SKILLS.map((s) => (
            <label key={s} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium ${skills.includes(s) ? 'border-brand bg-brand-soft text-teal-900' : 'border-line'}`}>
              <input type="checkbox" checked={skills.includes(s)} onChange={() => toggle(s)} className="h-4 w-4 accent-[#0f766e]" />
              {s}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Crew
        <select className={inputClass} value={crewId ?? ''} disabled={isLead} onChange={(e) => setCrewId(e.target.value || null)}>
          <option value="">Not in a crew</option>
          {state.crews.map((c) => <option key={c.id} value={c.id}>{crewName(state, c.id)}</option>)}
        </select>
        {isLead && <span className="text-xs font-normal">They lead this crew. To move them, make someone else the lead first.</span>}
      </label>

      {confirmRemove && existing && (
        <div className="rounded-xl bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-900">
          <p>
            <strong>Remove {existing.name}?</strong>{' '}
            {future.length
              ? `They have ${future.length} upcoming booking${future.length > 1 ? 's' : ''} (${futureProjects.join(', ')}). Those spots will open up.`
              : 'They have no upcoming bookings.'}
            {isLead && ' Someone else in their crew will become the lead.'}
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button className="!min-h-9 text-xs" onClick={() => setConfirmRemove(false)}>Keep</Button>
            <Button variant="dark" className="!min-h-9 !bg-red-700 text-xs" onClick={remove}>Remove</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function NewCrewDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useStore()
  const leads = new Set(state.crews.map((c) => c.leadId))
  const options = state.people.filter((p) => !leads.has(p.id)).sort((a, b) => Number(!!a.crewId) - Number(!!b.crewId) || a.name.localeCompare(b.name))
  const [leadId, setLeadId] = useState(options[0]?.id ?? '')
  const chosen = state.people.find((p) => p.id === leadId)

  const create = () => {
    if (!chosen) return
    dispatch({ type: 'createCrew', id: `crew-${Date.now().toString(36)}`, leadId }, `Created ${chosen.name}'s crew`)
    onClose()
  }

  return (
    <Modal
      title="New crew"
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={create} disabled={!chosen}>Create crew</Button>
        </>
      )}
    >
      <p className="text-sm text-muted">Every crew has a lead. Pick one, then drag people into the new crew.</p>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Crew lead
        <select className={inputClass} value={leadId} onChange={(e) => setLeadId(e.target.value)}>
          {options.map((p) => <option key={p.id} value={p.id}>{p.name}{p.crewId ? ` (now in ${crewName(state, p.crewId)})` : ''}</option>)}
        </select>
      </label>
      {chosen?.crewId && <p className="rounded-lg bg-orange-50 p-3 text-xs text-orange-900">{chosen.name} will leave {crewName(state, chosen.crewId)} to lead the new crew.</p>}
      {!options.length && <p className="text-sm text-muted">Everyone already leads a crew. Add a person first.</p>}
    </Modal>
  )
}
