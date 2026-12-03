import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { AiSource } from '../lib/ai'
import { addWeeks, fmtShort, addDays } from '../lib/dates'

type Variant = 'primary' | 'dark' | 'ghost' | 'mint'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  dark: 'bg-ink text-white hover:bg-ink-2',
  ghost: 'bg-white text-ink border border-[#d9dee3] hover:bg-gray-50',
  mint: 'bg-mint text-ink hover:brightness-95',
}

export function Button({ variant = 'ghost', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...rest}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    />
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-white ${className}`}>{children}</div>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Renders **bold** segments from AI text. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}
    </>
  )
}

export function SourceBadge({ source }: { source: AiSource }) {
  return source === 'ai'
    ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-dark">AI</span>
    : <span title="No AI key connected, so this answer comes from built-in rules" className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-muted">Demo mode</span>
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
}

export function WeekControls({
  start, count, onStart, onCount, options = [1, 2, 4, 8],
}: { start: string; count: number; onStart: (w: string) => void; onCount: (n: number) => void; options?: number[] }) {
  const end = addDays(addWeeks(start, count - 1), 4)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex overflow-hidden rounded-[10px] border border-[#d9dee3] bg-white">
        {options.map((n) => (
          <button
            key={n}
            onClick={() => onCount(n)}
            aria-pressed={n === count}
            className={`min-h-11 px-3 text-sm font-semibold ${n === count ? 'bg-ink text-white' : 'text-muted hover:bg-gray-50'}`}
          >
            {n} wk
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <button aria-label="Previous week" onClick={() => onStart(addWeeks(start, -1))} className="grid h-11 w-11 place-items-center rounded-[10px] border border-[#d9dee3] bg-white hover:bg-gray-50">
          <Chevron dir="left" />
        </button>
        <span className="min-w-40 text-center text-sm font-semibold">{fmtShort(start)} – {fmtShort(end)}</span>
        <button aria-label="Next week" onClick={() => onStart(addWeeks(start, 1))} className="grid h-11 w-11 place-items-center rounded-[10px] border border-[#d9dee3] bg-white hover:bg-gray-50">
          <Chevron dir="right" />
        </button>
      </div>
    </div>
  )
}

export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
    </svg>
  )
}

export function SparkIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/** A centered dialog. Closes on Esc or a click on the backdrop. */
export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[22px] font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-gray-100"><CloseIcon /></button>
        </div>
        {children}
        {footer && <div className="flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

export const inputClass = 'min-h-11 w-full rounded-[10px] border border-[#d9dee3] px-3 text-[15px] font-medium text-ink outline-none focus:border-brand'
