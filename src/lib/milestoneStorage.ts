import type { Milestone, NewMilestone } from '../types/milestone'

const STORAGE_KEY = 'dev-atlas.milestones.v1'

function isValidDateOnly(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function isMilestone(value: unknown): value is Milestone {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' && item.id.trim().length > 0 &&
    typeof item.projectId === 'string' && item.projectId.trim().length > 0 &&
    typeof item.title === 'string' && item.title.trim().length > 0 &&
    typeof item.description === 'string' &&
    typeof item.targetDate === 'string' && isValidDateOnly(item.targetDate) &&
    typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === 'string' && Number.isFinite(Date.parse(item.updatedAt))
  )
}

/** Reads once and distinguishes an empty timeline from unavailable or malformed storage. */
export function loadInitialMilestones(): { milestones: Milestone[]; storageAvailable: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return { milestones: [], storageAvailable: true }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return { milestones: [], storageAvailable: false }
    const valid = parsed.filter(isMilestone)
    return { milestones: valid, storageAvailable: valid.length === parsed.length }
  } catch {
    return { milestones: [], storageAvailable: false }
  }
}

export function saveMilestones(milestones: Milestone[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(milestones))
    return true
  } catch {
    return false
  }
}

export function createMilestone(input: NewMilestone): Milestone {
  const now = new Date().toISOString()
  return {
    ...input,
    id: window.crypto?.randomUUID?.() ?? `milestone-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  }
}

