import { useState } from 'react'
import { suggestFix, type AiResult, type FixSuggestion } from '../lib/ai'
import { fmtShort } from '../lib/dates'
import { byId, type Conflict } from '../lib/schedule'
import { useStore } from '../store/store'
import { Button, RichText, SourceBadge, Spinner } from './ui'

function ConflictCard({ conflict }: { conflict: Conflict }) {
  const { state, dispatch } = useStore()
  const projects = byId(state.projects)
  const [fix, setFix] = useState<AiResult<FixSuggestion> | null | 'loading' | 'none'>(null)
  const names = conflict.assignments.map((a) => projects.get(a.projectId)?.name ?? '')

  const run = async () => {
    setFix('loading')
    const r = await suggestFix(conflict, state)
    setFix(r ?? 'none')
  }

  const approve = (s: FixSuggestion) => {
    dispatch(
      {
        type: 'assign',
        items: [{ projectId: s.replaceProjectId, personId: s.candidate.id, week: conflict.week }],
        removeIds: [s.replaceAssignmentId],
      },
      `Fixed: ${s.candidate.name} now covers ${projects.get(s.replaceProjectId)?.name} (${fmtShort(conflict.week)})`,
    )
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-orange-200 bg-orange-50 p-3.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-orange-800">Double booking · week of {fmtShort(conflict.week)}</div>
      <p className="text-[13px] leading-relaxed text-orange-950">
        <strong>{conflict.person.name}</strong> is on <strong>{names[0]}</strong> and <strong>{names.slice(1).join(' + ')}</strong>.
      </p>

      {fix === null && <Button variant="dark" className="min-h-10 text-[13px]" onClick={run}>Suggest a fix</Button>}
      {fix === 'loading' && <span className="flex items-center gap-2 text-sm text-orange-900"><Spinner /> Finding someone free…</span>}
      {fix === 'none' && <p className="text-[13px] text-orange-950">No one is free that week. Try moving the project or adding a temp.</p>}
      {fix && typeof fix === 'object' && (
        <>
          <p className="text-[13px] leading-relaxed text-orange-950">
            Keep {conflict.person.name.split(' ')[0]} on {projects.get(fix.data.keepProjectId)?.name}. Put <strong>{fix.data.candidate.name}</strong> on {projects.get(fix.data.replaceProjectId)?.name} instead.{' '}
            <RichText text={fix.data.reason} />
          </p>
          <div className="flex items-center gap-2">
            <SourceBadge source={fix.source} />
            <span className="flex-1" />
            <Button className="min-h-10 text-[13px]" onClick={() => setFix(null)}>Dismiss</Button>
            <Button variant="primary" className="min-h-10 text-[13px]" onClick={() => approve(fix.data)}>Approve</Button>
          </div>
        </>
      )}
    </div>
  )
}

export default function ConflictPanel({ conflicts }: { conflicts: Conflict[] }) {
  if (!conflicts.length) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3.5 text-[13px] font-medium text-green-900">
        <span className="h-2 w-2 rounded-full bg-green-600" /> No double bookings in these weeks.
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {conflicts.map((c) => <ConflictCard key={`${c.person.id}|${c.week}|${c.assignments.length}`} conflict={c} />)}
    </div>
  )
}
