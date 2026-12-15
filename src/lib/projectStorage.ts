import type { NewProject, Project } from '../types/project'

const STORAGE_KEY = 'dev-atlas.projects.v1'

function isProject(value: unknown): value is Project {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.description === 'string' &&
    typeof item.status === 'string' &&
    Array.isArray(item.technologies) &&
    typeof item.updatedAt === 'string'
  )
}

export function loadProjects(): Project[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isProject) : []
  } catch {
    return []
  }
}

export function saveProjects(projects: Project[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
  } catch {
    // Storage may be disabled or full. The UI remains usable for this session.
  }
}

export function createProject(input: NewProject): Project {
  return {
    ...input,
    id: window.crypto?.randomUUID?.() ?? `project-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  }
}