import type { KnowledgeNote } from '../types/knowledge'

const STORAGE_KEY = 'dev-atlas.knowledge.v1'

function isKnowledgeNote(value: unknown): value is KnowledgeNote {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const note = value as Record<string, unknown>
  return (
    typeof note.id === 'string' && note.id.trim().length > 0 &&
    typeof note.title === 'string' && note.title.trim().length > 0 &&
    typeof note.content === 'string' &&
    typeof note.projectId === 'string' && note.projectId.trim().length > 0 &&
    typeof note.createdAt === 'string' && Number.isFinite(Date.parse(note.createdAt)) &&
    typeof note.updatedAt === 'string' && Number.isFinite(Date.parse(note.updatedAt))
  )
}

export function loadKnowledgeNotes(): KnowledgeNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isKnowledgeNote) : []
  } catch {
    return []
  }
}

export function saveKnowledgeNotes(notes: KnowledgeNote[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
    return true
  } catch {
    return false
  }
}

export function createKnowledgeNote(
  input: Pick<KnowledgeNote, 'title' | 'content' | 'projectId'>,
): KnowledgeNote {
  const now = new Date().toISOString()
  return {
    ...input,
    id: window.crypto?.randomUUID?.() ?? `note-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  }
}
