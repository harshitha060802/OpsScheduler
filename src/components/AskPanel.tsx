import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askSchedule, type AiSource } from '../lib/ai'
import { useStore } from '../store/store'
import { RichText, SourceBadge, SparkIcon, Spinner } from './ui'

type Msg = { role: 'user' | 'bot'; text: string; source?: AiSource }

const SUGGESTIONS = ["Who's free next week with electrical skills?", 'Any double bookings?', 'Where is Marco booked?']

export default function AskPanel() {
  const { state } = useStore()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [msgs, busy])

  const ask = async (q: string) => {
    const question = q.trim()
    if (!question || busy) return
    setInput('')
    setMsgs((m) => [...m, { role: 'user', text: question }])
    setBusy(true)
    const r = await askSchedule(question, state)
    setMsgs((m) => [...m, { role: 'bot', text: r.data, source: r.source }])
    setBusy(false)
  }

  const submit = (e: FormEvent) => { e.preventDefault(); ask(input) }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4" aria-label="Ask the schedule">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold"><SparkIcon className="text-brand" /> Ask the schedule</h2>

      <div className="flex max-h-80 flex-col gap-2.5 overflow-y-auto">
        {!msgs.length && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">Ask in plain English. Try:</p>
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => ask(s)} className="min-h-10 rounded-lg border border-line px-3 text-left text-[13px] hover:border-brand hover:bg-brand-soft">
                {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => m.role === 'user'
          ? <div key={i} className="max-w-[85%] self-end rounded-xl rounded-br-sm bg-ink px-3 py-2 text-[13px] leading-snug text-white">{m.text}</div>
          : (
            <div key={i} className="max-w-[92%] rounded-xl rounded-bl-sm border border-teal-100 bg-brand-soft px-3 py-2.5 text-[13px] leading-relaxed text-teal-950">
              <RichText text={m.text} />
              {m.source && <div className="mt-1.5"><SourceBadge source={m.source} /></div>}
            </div>
          ))}
        {busy && <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> Checking the schedule…</div>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex min-h-12 items-center gap-2 rounded-[10px] border border-[#d9dee3] py-1 pl-3 pr-1.5">
        <label htmlFor="ask-input" className="sr-only">Ask about the schedule</label>
        <input id="ask-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your schedule…" className="min-w-0 flex-1 text-sm outline-none" />
        <button type="submit" aria-label="Send" disabled={!input.trim() || busy} className="grid h-9 w-9 place-items-center rounded-lg bg-ink text-white disabled:opacity-40">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </section>
  )
}
