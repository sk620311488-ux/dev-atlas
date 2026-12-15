import type { TechnologyItem } from './technologyInventory.mjs'

export function buildTechnologyInventory(projects: Array<{
  id: string
  name: string
  technologies: string[]
}>): TechnologyItem[]
