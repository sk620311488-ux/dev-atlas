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

interface ProjectInput {
  id: string
  name: string
  technologies: string[]
}

const categoryRules: Array<[string, string[]]> = [
  ['Language', ['javascript', 'typescript', 'python', 'dart', 'java', 'kotlin', 'swift', 'go', 'rust', 'c', 'c++', 'c#', 'php', 'ruby']],
  ['Framework', ['react', 'angular', 'vue', 'svelte', 'next.js', 'nuxt', 'flutter', 'django', 'flask', 'express', 'spring']],
  ['Database', ['postgresql', 'postgres', 'mysql', 'sqlite', 'mongodb', 'redis', 'supabase', 'firebase']],
  ['Tooling', ['vite', 'webpack', 'git', 'docker', 'github actions', 'eslint', 'prettier']],
]

function getCategory(name: string): string {
  const normalized = name.toLowerCase()
  return categoryRules.find(([, names]) => names.includes(normalized))?.[0] ?? 'Other'
}

export function buildTechnologyInventory(projects: ProjectInput[]): TechnologyItem[] {
  const items = new Map<string, TechnologyItem>()
  for (const project of projects) {
    const seenInProject = new Set<string>()
    for (const rawName of project.technologies) {
      const name = rawName.trim()
      const key = name.toLowerCase()
      if (!key || seenInProject.has(key)) continue
      seenInProject.add(key)
      const existing = items.get(key)
      if (existing) existing.projects.push({ id: project.id, name: project.name })
      else items.set(key, { key, name, category: getCategory(name), projects: [{ id: project.id, name: project.name }] })
    }
  }
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name))
}
