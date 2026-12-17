export function inspectStorageCollection(storage, key, loadedCount) {
  let raw
  try {
    raw = storage.getItem(key)
  } catch {
    return { key, status: 'unavailable', recordCount: null, validCount: null, bytes: null }
  }

  if (raw === null) {
    return { key, status: 'empty', recordCount: 0, validCount: 0, bytes: 0 }
  }

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { key, status: 'corrupt', recordCount: null, validCount: 0, bytes: new Blob([raw]).size }
  }

  if (!Array.isArray(parsed)) {
    return { key, status: 'corrupt', recordCount: null, validCount: 0, bytes: new Blob([raw]).size }
  }

  return {
    key,
    status: parsed.length === loadedCount ? 'healthy' : 'partial',
    recordCount: parsed.length,
    validCount: loadedCount,
    bytes: new Blob([raw]).size,
  }
}

export function inspectWorkspaceStorage(storage, counts) {
  return [
    inspectStorageCollection(storage, 'dev-atlas.projects.v1', counts.projects),
    inspectStorageCollection(storage, 'dev-atlas.knowledge.v1', counts.notes),
    inspectStorageCollection(storage, 'dev-atlas.milestones.v1', counts.milestones),
  ]
}
