import { useMemo, useState } from 'react'
import { Button, Card, PageHeader, SourceBadge, SparkIcon, Spinner, WeekControls } from '../components/ui'
import { weeklySummary, type AiResult } from '../lib/ai'
import { addDays, addWeeks, fmtShort, mondayOf, thisWeek, weekRange, weeksFrom } from '../lib/dates'
import { bookingIndex, findConflicts, isActiveIn, TYPE_STYLE, utilization } from '../lib/schedule'
import { useStore } from '../store/store'

export default function Dashboard() {
  const { state } = useStore()
  const [start, setStart] = useState(thisWeek())
  const [count, setCount] = useState(4)
  const [filter, setFilter] = useState<'all' | 'start' | 'end'>('all')
  const [summary, setSummary] = useState<AiResult<string> | 'loading' | null>(null)
  const [copied, setCopied] = useState(false)

  const weeks = weeksFrom(start, count)
  const rangeEnd = addDays(addWeeks(start, count - 1), 4)
  const idx = useMemo(() => bookingIndex(state), [state])
  const conflicts = useMemo(() => findConflicts(state, weeks), [state, weeks])
  const util = weeks.map((w) => ({ w, ...utilization(state, w, idx) }))
  const active = state.projects.filter((p) => weeks.some((w) => isActiveIn(p, w)))
  const scheduled = new Set(state.assignments.filter((a) => weeks.includes(a.week)).map((a) => a.personId)).size

  const short = weeks.flatMap((w) => state.projects
    .filter((p) => isActiveIn(p, w))
    .map((p) => ({ p, w, have: state.assignments.filter((a) => a.projectId === p.id && a.week === w).length }))
    .filter((x) => x.have < x.p.crewSize))

  const events = [
    ...state.projects.filter((p) => p.start >= start && p.start <= rangeEnd).map((p) => ({ p, kind: 'start' as const, date: p.start })),
    ...state.projects.filter((p) => p.end >= start && p.end <= rangeEnd).map((p) => ({ p, kind: 'end' as const, date: p.end })),
  ].filter((e) => filter === 'all' || e.kind === filter).sort((a, b) => a.date.localeCompare(b.date))

  const generate = async () => {
    setSummary('loading')
    setCopied(false)
    setSummary(await weeklySummary(state, mondayOf(start)))
  }

  const lines = summary && summary !== 'loading' ? summary.data.split('\n').map((l) => l.trim()).filter(Boolean) : []
  const headline = lines[0]?.replace(/^#+\s*/, '')
  const bullets = lines.slice(1).map((l) => l.replace(/^[-•*]\s*/, ''))

  const copy = async () => {
    if (!summary || summary === 'loading') return
    try {
      await navigator.clipboard.writeText(`${headline}\n\n${bullets.map((b) => `• ${b}`).join('\n')}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const kpis = [
    { label: 'People scheduled', value: `${scheduled} / ${state.people.length}`, note: `in these ${count} weeks`, tone: '' },
    { label: 'Active projects', value: String(active.length), note: `${events.filter((e) => e.kind === 'start').length} starting`, tone: '' },
    { label: 'Utilization this week', value: `${util[0].pct}%`, note: `${util[0].busy} of ${util[0].total} people`, tone: 'text-brand' },
    { label: 'Double bookings', value: String(conflicts.length), note: conflicts.length ? 'Fix in People view' : 'All clear', tone: conflicts.length ? 'text-orange-700' : 'text-green-700' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Dashboard"
        subtitle={`${fmtShort(start)} – ${fmtShort(rangeEnd)}`}
        actions={<Button variant="dark" onClick={generate} disabled={summary === 'loading'}><SparkIcon /> Weekly summary</Button>}
      />
      <WeekControls start={start} count={count} onStart={setStart} onCount={setCount} options={[2, 4, 8]} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3.5">
        {kpis.map((k) => (
          <Card key={k.label} className="p-[18px]">
            <div className="text-[13px] text-muted">{k.label}</div>
            <div className={`mt-1.5 font-display text-[32px] font-bold leading-none ${k.tone}`}>{k.value}</div>
            <div className="mt-1.5 text-xs text-muted">{k.note}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[2_1_440px] flex-col gap-5">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-bold">Crew utilization by week</h2>
            <div className="flex flex-col gap-3">
              {util.map((u) => (
                <div key={u.w} className="grid grid-cols-[90px_minmax(0,1fr)_88px] items-center gap-3 text-[13px]">
                  <div className="text-muted">{fmtShort(u.w)}</div>
                  <div className="h-3 overflow-hidden rounded-md bg-gray-100">
                    <div className={`h-3 rounded-md ${u.pct >= 95 ? 'bg-orange-600' : 'bg-brand'}`} style={{ width: `${u.pct}%` }} />
                  </div>
                  <div className="text-right font-semibold">{u.pct}% <span className="font-normal text-muted">({u.busy})</span></div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Starting and ending</h2>
              <div className="flex rounded-[10px] bg-gray-100 p-1 text-[13px] font-semibold">
                {(['all', 'start', 'end'] as const).map((f) => (
                  <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`min-h-9 rounded-lg px-3 ${filter === f ? 'bg-white shadow-sm' : 'text-muted'}`}>
                    {f === 'all' ? 'All' : f === 'start' ? 'Starting' : 'Ending'}
                  </button>
                ))}
              </div>
            </div>
            {events.map((e) => (
              <div key={`${e.p.id}-${e.kind}`} className="flex items-center justify-between gap-3 border-t border-gray-100 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${e.kind === 'start' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                    {e.kind === 'start' ? 'Starts' : 'Ends'} {fmtShort(e.date)}
                  </span>
                  <span className="font-semibold">{e.p.name}</span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_STYLE[e.p.type].tag}`}>{e.p.type}</span>
              </div>
            ))}
            {!events.length && <p className="border-t border-gray-100 pt-3 text-sm text-muted">Nothing starts or ends in these weeks.</p>}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-bold">Short on crew</h2>
            {short.slice(0, 8).map((x) => (
              <div key={`${x.p.id}-${x.w}`} className="flex justify-between gap-3 border-t border-gray-100 py-2.5 text-sm">
                <span><span className="font-semibold">{x.p.name}</span> <span className="text-muted">· week of {fmtShort(x.w)}</span></span>
                <span className="font-semibold text-orange-700">{x.have} of {x.p.crewSize}</span>
              </div>
            ))}
            {!short.length && <p className="border-t border-gray-100 pt-3 text-sm text-muted">Every project is fully staffed.</p>}
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-2xl bg-ink p-[22px] text-gray-200" aria-live="polite">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mint">
            <SparkIcon className="h-4 w-4" /> Weekly summary
            {summary && summary !== 'loading' && <SourceBadge source={summary.source} />}
          </div>
          {!summary && (
            <>
              <p className="text-sm leading-relaxed">Get a short briefing for the week of {weekRange(mondayOf(start))}: how busy the crews are, clashes, and what's starting or ending.</p>
              <Button variant="mint" onClick={generate}>Write this week's summary</Button>
            </>
          )}
          {summary === 'loading' && <span className="flex items-center gap-2 text-sm"><Spinner /> Writing summary…</span>}
          {summary && summary !== 'loading' && (
            <>
              <h3 className="font-display text-xl font-bold text-white">{headline}</h3>
              <ul className="list-disc pl-5 text-sm leading-relaxed">
                {bullets.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button variant="mint" onClick={copy}>{copied ? 'Copied' : 'Copy for email'}</Button>
                <Button className="!border-gray-600 !bg-transparent !text-white hover:!bg-ink-2" onClick={generate}>Regenerate</Button>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
