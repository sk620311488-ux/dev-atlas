export type ProjectStatus = 'In progress' | 'Planning' | 'Paused'

export interface Project {
  id: string
  name: string
  description: string
  status: ProjectStatus
  technologies: string[]
  updatedAt: string
}

export type NewProject = Pick<Project, 'name' | 'description' | 'status' | 'technologies'>