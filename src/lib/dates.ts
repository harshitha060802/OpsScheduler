const pad = (n: number) => String(n).padStart(2, '0')

export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const fromIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const mondayOf = (s: string) => {
  const d = fromIso(s)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toIso(d)
}

export const today = () => toIso(new Date())
export const thisWeek = () => mondayOf(today())

export const addDays = (s: string, n: number) => {
  const d = fromIso(s)
  d.setDate(d.getDate() + n)
  return toIso(d)
}

export const addWeeks = (s: string, n: number) => addDays(s, n * 7)

export const weeksFrom = (start: string, count: number) =>
  Array.from({ length: count }, (_, i) => addWeeks(start, i))

/** Mondays of every week that overlaps [start, end] */
export const weeksBetween = (start: string, end: string) => {
  const out: string[] = []
  for (let w = mondayOf(start); w <= end; w = addWeeks(w, 1)) out.push(w)
  return out
}

export const fmtShort = (s: string) =>
  fromIso(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export const fmtLong = (s: string) =>
  fromIso(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const weekRange = (w: string) => `${fmtShort(w)} – ${fmtShort(addDays(w, 4))}`
