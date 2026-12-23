import type { NewProject, Project } from '../types/project'

const STORAGE_KEY = 'dev-atlas.projects.v1'
const VALID_STATUSES = new Set(['In progress', 'Planning', 'Paused'])

function isProject(value: unknown): value is Project {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' && item.id.trim().length > 0 &&
    typeof item.name === 'string' && item.name.trim().length > 0 &&
    typeof item.description === 'string' &&
    typeof item.status === 'string' && VALID_STATUSES.has(item.status) &&
    Array.isArray(item.technologies) &&
    item.technologies.every((technology) => typeof technology === 'string') &&
    typeof item.updatedAt === 'string' &&
    Number.isFinite(Date.parse(item.updatedAt))
  )
}

/**
 * Returns true when a workspace exists, false when none exists, and null
 * when browser storage cannot be read. Unknown must never be treated as new.
 */
export function hasStoredWorkspace(): boolean | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return null
  }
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

/**
 * Chooses startup data without replacing a possibly inaccessible workspace
 * with demo content. Starter projects are used only for a confirmed new install.
 */
export function loadInitialWorkspace(starterProjects: Project[]): {
  projects: Project[]
  storageAvailable: boolean
} {
  try {
    // Read once so a temporary storage failure cannot occur between a
    // separate existence check and the actual workspace load.
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (raw === null) {
      return { projects: starterProjects, storageAvailable: true }
    }

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return { projects: [], storageAvailable: false }
    }

    const valid = parsed.filter(isProject)
    return { projects: valid, storageAvailable: valid.length === parsed.length }
  } catch {
    // Malformed or inaccessible storage is not a confirmed new installation.
    // Do not seed or automatically persist demo data in this state.
    return { projects: [], storageAvailable: false }
  }
}

/**
 * Saves the workspace and reports whether the browser accepted the write.
 * A false result means the current session may continue, but data is not safely persisted.
 */
export function saveProjects(projects: Project[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
    return true
  } catch {
    return false
  }
}

export function createProject(input: NewProject): Project {
  return {
    ...input,
    id: window.crypto?.randomUUID?.() ?? `project-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  }
}

