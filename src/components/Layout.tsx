import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { APP_NAME_PARTS } from '../config'
import { COMPANY } from '../data/seed'
import { useStore } from '../store/store'

const NAV = [
  { to: '/', label: 'Project board', end: true },
  { to: '/people', label: 'People view' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/projects', label: 'Projects' },
  { to: '/crews', label: 'Crews' },
]

function Logo() {
  return (
    <div className="font-display text-[22px] font-bold text-white">
      {APP_NAME_PARTS[0]}<span className="text-mint">{APP_NAME_PARTS[1]}</span>
    </div>
  )
}

export default function Layout() {
  const { dispatch, toast, dismissToast } = useStore()
  const [open, setOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="flex items-center justify-between bg-ink px-4 py-3 md:hidden">
        <Logo />
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu" className="grid h-11 w-11 place-items-center rounded-lg text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>

      <nav className={`${open ? 'flex' : 'hidden'} flex-col gap-1.5 bg-ink px-4 py-6 text-gray-200 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0`}>
        <div className="hidden px-2 pb-5 md:block"><Logo /></div>
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `rounded-lg px-3 py-2.5 text-sm ${isActive ? 'bg-ink-2 font-semibold text-white' : 'text-gray-300 hover:bg-ink-2 hover:text-white'}`}
          >
            {n.label}
          </NavLink>
        ))}
        <div className="mt-6 rounded-xl bg-ink-2 p-3 text-xs leading-relaxed text-gray-300 md:mt-auto">
          Demo company
          <div className="font-semibold text-white">{COMPANY}</div>
          <p className="mt-2 text-gray-400">All names and projects are made up. Changes save in this browser only.</p>
          <button
            onClick={() => {
              if (!confirmReset) { setConfirmReset(true); window.setTimeout(() => setConfirmReset(false), 4000); return }
              setConfirmReset(false)
              dispatch({ type: 'reset' }, 'Demo data reset')
            }}
            className="mt-3 min-h-9 w-full rounded-lg border border-gray-600 text-xs font-semibold text-white hover:bg-ink"
          >
            {confirmReset ? 'Click again to reset' : 'Reset demo'}
          </button>
        </div>
      </nav>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-7">
        <Outlet />
      </main>

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-ink py-2.5 pl-4 pr-2.5 text-sm text-white shadow-xl">
          <span>{toast.text}</span>
          {toast.undoable && (
            <button onClick={() => { dispatch({ type: 'undo' }); dismissToast() }} className="min-h-9 rounded-lg bg-mint px-3 text-[13px] font-semibold text-ink">
              Undo
            </button>
          )}
          <button onClick={dismissToast} aria-label="Dismiss" className="grid h-9 w-9 place-items-center rounded-lg text-gray-400 hover:text-white">×</button>
        </div>
      )}
    </div>
  )
}
