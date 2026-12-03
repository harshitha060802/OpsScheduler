export type Role = 'lead' | 'member'
export type Skill = 'Solar' | 'Electrical' | 'Roofing' | 'Framing' | 'Remodel'
export type ProjectType = 'Solar' | 'Roofing' | 'Remodel' | 'Electrical'

export const SKILLS: Skill[] = ['Solar', 'Electrical', 'Roofing', 'Framing', 'Remodel']
export const PROJECT_TYPES: ProjectType[] = ['Solar', 'Roofing', 'Remodel', 'Electrical']

export interface Person {
  id: string
  name: string
  role: Role
  skills: Skill[]
  crewId: string | null
}

export interface Crew {
  id: string
  leadId: string
}

export interface Project {
  id: string
  name: string
  client: string
  type: ProjectType
  /** ISO date of the Monday the project starts */
  start: string
  /** ISO date of the last working day */
  end: string
  /** People needed each week */
  crewSize: number
}

export interface Assignment {
  id: string
  projectId: string
  personId: string
  /** ISO date of the week's Monday */
  week: string
}

export interface ScheduleState {
  people: Person[]
  crews: Crew[]
  projects: Project[]
  assignments: Assignment[]
}
