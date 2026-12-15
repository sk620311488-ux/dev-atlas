const VALID_STATUSES = new Set(['Planning', 'In progress', 'Paused'])
const MAX_PROJECTS = 1000

function isProject(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 &&
    typeof value.name === 'string' && value.name.trim().length > 0 &&
    typeof value.description === 'string' &&
    VALID_STATUSES.has(value.status) &&
    Array.isArray(value.technologies) &&
    value.technologies.every((item) => typeof item === 'string') &&
    typeof value.updatedAt === 'string' &&
    Number.isFinite(Date.parse(value.updatedAt))
  )
}

function validateProjects(projects) {
  if (!Array.isArray(projects)) throw new Error('Backup projects must be a list.')
  if (projects.length > MAX_PROJECTS) throw new Error('This backup contains too many projects.')
  if (!projects.every(isProject)) throw new Error('Backup contains an invalid project entry.')
  const ids = projects.map((project) => project.id)
  if (new Set(ids).size !== ids.length) throw new Error('Backup contains duplicate project IDs.')
  return projects
}

export function createBackup(projects, exportedAt = new Date().toISOString()) {
  return {
    app: 'DevAtlas',
    schemaVersion: 1,
    exportedAt,
    projects: validateProjects(projects),
  }
}

export function parseBackup(contents) {
  let backup
  try {
    backup = JSON.parse(contents)
  } catch {
    throw new Error('This file is not valid JSON.')
  }

  if (typeof backup !== 'object' || backup === null || Array.isArray(backup)) {
    throw new Error('This file is not a DevAtlas backup.')
  }
  if (backup.app !== 'DevAtlas') throw new Error('This backup was not created by DevAtlas.')
  if (backup.schemaVersion !== 1) throw new Error('This backup version is not supported.')
  if (typeof backup.exportedAt !== 'string' || !Number.isFinite(Date.parse(backup.exportedAt))) {
    throw new Error('Backup date is missing or invalid.')
  }

  return validateProjects(backup.projects)
}
