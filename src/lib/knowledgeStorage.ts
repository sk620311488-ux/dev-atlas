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
  return loadInitialKnowledgeNotes().notes
}

/**
 * Reads the notes once and distinguishes an empty library from unreadable
 * or malformed storage so the UI cannot automatically overwrite unknown data.
 */
export function loadInitialKnowledgeNotes(): {
  notes: KnowledgeNote[]
  storageAvailable: boolean
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return { notes: [], storageAvailable: true }

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return { notes: [], storageAvailable: false }

    const valid = parsed.filter(isKnowledgeNote)
    return { notes: valid, storageAvailable: valid.length === parsed.length }
  } catch {
    return { notes: [], storageAvailable: false }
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

