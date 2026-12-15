const categoryRules = [
  ['Language', ['javascript', 'typescript', 'python', 'dart', 'java', 'kotlin', 'swift', 'go', 'rust', 'c', 'c++', 'c#', 'php', 'ruby']],
  ['Framework', ['react', 'angular', 'vue', 'svelte', 'next.js', 'nuxt', 'flutter', 'django', 'flask', 'express', 'spring']],
  ['Database', ['postgresql', 'postgres', 'mysql', 'sqlite', 'mongodb', 'redis', 'supabase', 'firebase']],
  ['Tooling', ['vite', 'webpack', 'git', 'docker', 'github actions', 'eslint', 'prettier']],
]

function getCategory(name) {
  const normalized = name.toLowerCase()
  return categoryRules.find(([, names]) => names.includes(normalized))?.[0] ?? 'Other'
}

export function buildTechnologyInventory(projects) {
  const items = new Map()
  for (const project of projects) {
    const seenInProject = new Set()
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
