const STORAGE_KEYS = {
  projects: 'dev-atlas.projects.v1',
  notes: 'dev-atlas.knowledge.v1',
  milestones: 'dev-atlas.milestones.v1',
}

/**
 * Writes a validated backup as one recoverable operation.
 * If any write fails, previously stored values are restored where possible.
 */
export function restoreBackupData(backup, storage = window.localStorage) {
  const writes = [
    [STORAGE_KEYS.projects, JSON.stringify(backup.projects)],
  ]

  if (backup.schemaVersion === 2) {
    writes.push(
      [STORAGE_KEYS.notes, JSON.stringify(backup.notes)],
      [STORAGE_KEYS.milestones, JSON.stringify(backup.milestones)],
    )
  }

  const previous = writes.map(([key]) => [key, storage.getItem(key)])
  try {
    for (const [key, value] of writes) storage.setItem(key, value)
    return { restoredCollections: backup.schemaVersion === 2 ? 3 : 1 }
  } catch {
    for (const [key, value] of previous) {
      try {
        if (value === null) storage.removeItem(key)
        else storage.setItem(key, value)
      } catch {
        // Best-effort rollback; caller receives a failure and must not continue.
      }
    }
    throw new Error('Restore could not be completed because browser storage is unavailable. Existing data was preserved where the browser allowed rollback.')
  }
}
