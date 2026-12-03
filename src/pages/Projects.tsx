import { useState } from 'react'
import { Button, Card, PageHeader, RichText, SourceBadge, SparkIcon, Spinner } from '../components/ui'
import { PROJECT_TYPES, type Project, type ProjectType } from '../data/types'
import { bestCrew, crewStatus, draftProject, type AiResult, type AiSource, type CrewPick, type ProjectDraft } from '../lib/ai'
import { addDays, addWeeks, fmtLong, fmtShort, mondayOf, thisWeek } from '../lib/dates'
import { crewName, projectWeeks, TYPE_STYLE } from '../lib/schedule'
import { useStore, type NewAssignment } from '../store/store'

const EXAMPLE = 'Roof replacement for Mesa Homes, Jan 19 to Feb 6, need 4 people with one roofing lead.'

const blankDraft = (): ProjectDraft => {
  const start = addWeeks(thisWeek(), 1)
  return { name: '', client: '', type: 'Solar', start, end: addDays(addWeeks(start, 3), 4), crewSize: 4 }
}

export default function Projects() {
  const { state, dispatch } = useStore()
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<ProjectDraft | null>(null)
  const [source, setSource] = useState<AiSource | null>(null)
  const [loading, setLoading] = useState(false)
  const [crew, setCrew] = useState<AiResult<CrewPick> | null>(null)
  const [useCrew, setUseCrew] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const sorted = [...state.projects].sort((a, b) => a.start.localeCompare(b.start))
  const asProject = (d: ProjectDraft): Project => ({ id: 'draft', ...d, start: mondayOf(d.start) })

  const suggestCrew = async (d: ProjectDraft) => {
    const r = await bestCrew(state, asProject(d), mondayOf(d.start))
    setCrew(r)
  }

  const fill = async () => {
    if (!text.trim()) return
    setLoading(true)
    const r = await draftProject(text)
    setEditingId(null)
    setDraft(r.data)
    setSource(r.source)
    await suggestCrew(r.data)
    setLoading(false)
  }

  const manual = () => { const d = blankDraft(); setEditingId(null); setDraft(d); setSource(null); setCrew(null); suggestCrew(d) }

  const startEdit = (p: Project) => {
    setEditingId(p.id)
    setDraft({ name: p.name, client: p.client, type: p.type, start: p.start, end: p.end, crewSize: p.crewSize })
    setSource(null)
    setCrew(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeForm = () => { setDraft(null); setCrew(null); setEditingId(null); setSource(null) }

  const saveEdit = () => {
    if (!draft || !editingId || !draft.name.trim()) return
    const end = draft.end < draft.start ? addDays(mondayOf(draft.start), 4) : draft.end
    dispatch({ type: 'updateProject', project: { ...draft, id: editingId, name: draft.name.trim(), client: draft.client.trim(), end } }, `Saved ${draft.name.trim()}`)
    closeForm()
  }

  const outside = editingId && draft
    ? state.assignments.filter((a) => a.projectId === editingId && (a.week < mondayOf(draft.start) || a.week > draft.end)).length
    : 0


  const update = <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  const create = () => {
    if (!draft || !draft.name.trim()) return
    const project: Project = {
      ...draft,
      id: `p-${Date.now().toString(36)}`,
      name: draft.name.trim(),
      client: draft.client.trim(),
      start: mondayOf(draft.start),
      end: draft.end < draft.start ? addDays(mondayOf(draft.start), 4) : draft.end,
    }
    const items: NewAssignment[] = []
    if (useCrew && crew) {
      for (const week of projectWeeks(project)) {
        for (const m of crewStatus(state, crew.data.crewId, week, project.id)) {
          if (m.status === 'free') items.push({ projectId: project.id, personId: m.person.id, week })
        }
      }
    }
    dispatch({ type: 'addProject', project, items }, `Created ${project.name}${items.length ? ` and assigned ${crewName(state, crew!.data.crewId)}` : ''}`)
    setText('')
    closeForm()
  }

  const input = 'min-h-11 rounded-[10px] border border-[#d9dee3] px-3 text-[15px] font-medium text-ink'

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Projects" subtitle={`${state.projects.length} projects`} />

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-4">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="font-display text-lg font-bold">New project</h2>
            <label htmlFor="desc" className="text-[13px] font-semibold text-muted">Describe the job in a sentence. AI fills in the form, and you check it before saving.</label>
            <textarea
              id="desc"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={EXAMPLE}
              className="resize-none rounded-[10px] border border-[#d9dee3] p-3 text-[15px] leading-relaxed outline-none focus:border-brand"
            />
            <div className="flex flex-wrap justify-end gap-2">
              {!text && <Button onClick={() => setText(EXAMPLE)}>Use an example</Button>}
              <Button onClick={manual}>Fill in myself</Button>
              <Button variant="dark" onClick={fill} disabled={!text.trim() || loading}>
                {loading ? <Spinner /> : <SparkIcon />} Fill in with AI
              </Button>
            </div>
          </Card>

          {draft && (
            <Card className="flex flex-col gap-4 border-2 !border-mint p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold">{editingId ? 'Edit project' : 'Check the details'}</h2>
                {source && <span className="flex items-center gap-2 text-xs font-semibold text-brand-dark">Filled in for you <SourceBadge source={source} /></span>}
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Project name
                  <input className={input} value={draft.name} onChange={(e) => update('name', e.target.value)} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Client
                  <input className={input} value={draft.client} onChange={(e) => update('client', e.target.value)} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Type
                  <select className={input} value={draft.type} onChange={(e) => { const d = { ...draft, type: e.target.value as ProjectType }; setDraft(d); if (!editingId) suggestCrew(d) }}>
                    {PROJECT_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">People needed per week
                  <input type="number" min={1} max={20} className={input} value={draft.crewSize} onChange={(e) => update('crewSize', Number(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Start week (Monday)
                  <input type="date" className={input} value={draft.start} onChange={(e) => { const d = { ...draft, start: e.target.value }; setDraft(d); if (!editingId) suggestCrew(d) }} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">End date
                  <input type="date" className={input} value={draft.end} onChange={(e) => update('end', e.target.value)} />
                </label>
              </div>

              {editingId && outside > 0 && (
                <p className="rounded-[10px] bg-orange-50 p-3 text-[13px] text-orange-900">
                  {outside} booking{outside > 1 ? 's fall' : ' falls'} outside the new dates and will be removed when you save.
                </p>
              )}

              {crew && !editingId && (
                <div className="rounded-[10px] bg-brand-soft p-3.5 text-[13px] leading-relaxed text-teal-950">
                  <div className="mb-1 flex items-center gap-2 font-semibold">Suggested crew: {crewName(state, crew.data.crewId)} <SourceBadge source={crew.source} /></div>
                  <RichText text={crew.data.reason} />
                  <label className="mt-2 flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={useCrew} onChange={(e) => setUseCrew(e.target.checked)} className="h-4 w-4 accent-[#0f766e]" />
                    Assign this crew for every week they're free
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button onClick={closeForm}>Cancel</Button>
                {editingId
                  ? <Button variant="primary" onClick={saveEdit} disabled={!draft.name.trim()}>Save changes</Button>
                  : <Button variant="primary" onClick={create} disabled={!draft.name.trim()}>Create project</Button>}
              </div>
            </Card>
          )}
        </div>

        <Card className="min-w-0 flex-[1_1_420px] overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th className="px-4 py-3">Project</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Dates</th><th className="px-3 py-3 text-right">Crew</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b border-gray-100 last:border-0">
                  <td className="px-4 py-3"><div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.client}</div></td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_STYLE[p.type].tag}`}>{p.type}</span></td>
                  <td className="px-3 py-3 text-muted" title={`${fmtLong(p.start)} – ${fmtLong(p.end)}`}>{fmtShort(p.start)} – {fmtShort(p.end)}</td>
                  <td className="px-3 py-3 text-right font-semibold">{p.crewSize}</td>
                  <td className="px-3 py-2 text-right">
                    {confirmDelete === p.id ? (
                      <span className="flex flex-col items-end gap-1.5">
                        <span className="text-xs text-red-800">Delete with {state.assignments.filter((a) => a.projectId === p.id).length} bookings?</span>
                        <span className="flex gap-1.5">
                          <Button className="!min-h-9 text-xs" onClick={() => setConfirmDelete(null)}>Keep</Button>
                          <Button variant="dark" className="!min-h-9 !bg-red-700 text-xs" onClick={() => { setConfirmDelete(null); if (editingId === p.id) closeForm(); dispatch({ type: 'deleteProject', id: p.id }, `Deleted ${p.name}`) }}>Delete</Button>
                        </span>
                      </span>
                    ) : (
                      <span className="flex justify-end gap-1">
                        <Button className="!min-h-9 !px-3 text-xs" onClick={() => startEdit(p)}>Edit</Button>
                        <Button className="!min-h-9 !px-3 text-xs !text-red-700" onClick={() => setConfirmDelete(p.id)}>Delete</Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  )
}
