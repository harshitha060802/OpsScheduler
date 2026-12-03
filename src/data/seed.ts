import { addDays, addWeeks, thisWeek, weeksBetween } from '../lib/dates'
import type { Assignment, Crew, Person, Project, ScheduleState, Skill } from './types'

/**
 * Demo data for the made-up company "Desert Ridge Builders".
 * Every date is relative to the current week, so the demo always looks live.
 */
export const COMPANY = 'Desert Ridge Builders'

const p = (id: string, name: string, role: Person['role'], skills: Skill[], crewId: string | null): Person => ({
  id, name, role, skills, crewId,
})

const PEOPLE: Person[] = [
  p('ana', 'Ana Ruiz', 'lead', ['Electrical', 'Solar'], 'crew-ana'),
  p('nina', 'Nina Cole', 'member', ['Solar', 'Electrical'], 'crew-ana'),
  p('leo', 'Leo Grant', 'member', ['Solar'], 'crew-ana'),
  p('kai', 'Kai Moreno', 'member', ['Electrical'], 'crew-ana'),

  p('marco', 'Marco Diaz', 'lead', ['Roofing', 'Framing'], 'crew-marco'),
  p('tom', 'Tom Walsh', 'member', ['Roofing'], 'crew-marco'),
  p('ravi', 'Ravi Shah', 'member', ['Roofing', 'Solar'], 'crew-marco'),
  p('ben', 'Ben Ellis', 'member', ['Roofing'], 'crew-marco'),

  p('priya', 'Priya Nair', 'lead', ['Remodel', 'Framing'], 'crew-priya'),
  p('lena', 'Lena Brooks', 'member', ['Framing', 'Remodel'], 'crew-priya'),
  p('omar', 'Omar Haddad', 'member', ['Remodel'], 'crew-priya'),

  p('jonah', 'Jonah Reed', 'lead', ['Solar', 'Electrical'], 'crew-jonah'),
  p('jordan', 'Jordan Kim', 'member', ['Solar'], 'crew-jonah'),
  p('dev', 'Dev Patel', 'member', ['Solar', 'Roofing'], 'crew-jonah'),
  p('eli', 'Eli Novak', 'member', ['Solar'], 'crew-jonah'),

  p('carmen', 'Carmen Silva', 'lead', ['Electrical'], 'crew-carmen'),
  p('sam', 'Sam Ortiz', 'member', ['Electrical', 'Solar'], 'crew-carmen'),
  p('maya', 'Maya Chen', 'member', ['Electrical'], 'crew-carmen'),
  p('luis', 'Luis Ortega', 'member', ['Electrical', 'Framing'], 'crew-carmen'),

  p('grace', 'Grace Hall', 'member', ['Solar'], null),
  p('felix', 'Felix Tran', 'member', ['Solar', 'Electrical'], null),
  p('rosa', 'Rosa Medina', 'member', ['Remodel', 'Framing'], null),
  p('ian', 'Ian Foster', 'member', ['Roofing', 'Framing'], null),
  p('zoe', 'Zoe Park', 'member', ['Solar', 'Electrical'], null),
  p('hank', 'Hank Miller', 'member', ['Roofing'], null),
]

const CREWS: Crew[] = [
  { id: 'crew-ana', leadId: 'ana' },
  { id: 'crew-marco', leadId: 'marco' },
  { id: 'crew-priya', leadId: 'priya' },
  { id: 'crew-jonah', leadId: 'jonah' },
  { id: 'crew-carmen', leadId: 'carmen' },
]

export function buildSeed(): ScheduleState {
  const W = thisWeek()
  const wk = (n: number) => addWeeks(W, n)
  const fri = (n: number) => addDays(wk(n), 4)

  const projects: Project[] = [
    { id: 'p-mesa', name: 'Mesa Roof', client: 'Mesa Homes', type: 'Roofing', start: wk(-1), end: fri(4), crewSize: 4 },
    { id: 'p-saguaro', name: 'Saguaro Solar', client: 'Saguaro Schools', type: 'Solar', start: wk(0), end: fri(5), crewSize: 6 },
    { id: 'p-catalina', name: 'Catalina Remodel', client: 'Catalina Dental', type: 'Remodel', start: wk(-2), end: fri(2), crewSize: 3 },
    { id: 'p-tempe', name: 'Tempe Office Fit-out', client: 'Tempe Labs', type: 'Electrical', start: wk(1), end: fri(4), crewSize: 4 },
    { id: 'p-oro', name: 'Oro Valley Solar', client: 'Oro Valley Library', type: 'Solar', start: wk(2), end: fri(7), crewSize: 5 },
    { id: 'p-sabino', name: 'Sabino Warehouse Roof', client: 'Sabino Logistics', type: 'Roofing', start: wk(5), end: fri(7), crewSize: 4 },
    { id: 'p-bloom', name: 'Desert Bloom Clinic', client: 'Desert Bloom Health', type: 'Electrical', start: wk(-3), end: fri(0), crewSize: 3 },
    { id: 'p-pima', name: 'Pima Panels Retrofit', client: 'Pima County Rec', type: 'Solar', start: wk(6), end: fri(8), crewSize: 4 },
  ]

  const assignments: Assignment[] = []
  let n = 0
  const put = (projectId: string, from: number, to: number, ids: string[]) => {
    for (const week of weeksBetween(wk(from), fri(to)))
      for (const personId of ids) assignments.push({ id: `a${++n}`, projectId, personId, week })
  }

  put('p-mesa', -1, 1, ['marco', 'tom', 'ravi', 'ben'])
  put('p-mesa', 2, 4, ['marco', 'tom', 'ravi', 'ben', 'hank'])
  put('p-saguaro', 0, 5, ['jonah', 'jordan', 'dev', 'eli', 'grace', 'felix'])
  put('p-saguaro', 2, 2, ['marco']) // deliberate double booking for the demo
  put('p-catalina', -2, 2, ['priya', 'lena', 'omar'])
  put('p-tempe', 1, 4, ['carmen', 'sam', 'maya', 'luis'])
  put('p-oro', 2, 7, ['ana', 'nina', 'leo', 'kai'])
  put('p-oro', 3, 7, ['zoe'])
  put('p-sabino', 5, 7, ['marco', 'tom', 'ravi', 'ben'])
  put('p-bloom', -3, 0, ['carmen', 'sam', 'maya'])
  put('p-pima', 6, 8, ['jonah', 'jordan', 'dev', 'eli'])

  return { people: PEOPLE, crews: CREWS, projects, assignments }
}
