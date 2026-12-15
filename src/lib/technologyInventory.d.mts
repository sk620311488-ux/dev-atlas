export interface TechnologyProject {
  id: string
  name: string
}

export interface TechnologyItem {
  key: string
  name: string
  category: string
  projects: TechnologyProject[]
}

export function buildTechnologyInventory(projects: Array<{
  id: string
  name: string
  technologies: string[]
}>): TechnologyItem[]
