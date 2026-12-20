const VALID_STATUSES = new Set(['Planning', 'In progress', 'Paused'])
const MAX_RECORDS = 1000

function isDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isProject(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 &&
    typeof value.name === 'string' && value.name.trim().length > 0 &&
    typeof value.description === 'string' &&
    VALID_STATUSES.has(value.status) &&
    Array.isArray(value.technologies) &&
    value.technologies.every((item) => typeof item === 'string') &&
    isDate(value.updatedAt)
  )
}

function isNote(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 &&
    typeof value.title === 'string' && value.title.trim().length > 0 &&
    typeof value.content === 'string' &&
    typeof value.projectId === 'string' && value.projectId.trim().length > 0 &&
    isDate(value.createdAt) && isDate(value.updatedAt)
  )
}

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function isMilestone(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 &&
    typeof value.projectId === 'string' && value.projectId.trim().length > 0 &&
    typeof value.title === 'string' && value.title.trim().length > 0 &&
    typeof value.description === 'string' &&
    isValidDateOnly(value.targetDate) &&
    isDate(value.createdAt) && isDate(value.updatedAt)
  )
}

function validateRecords(records, validator, label) {
  if (!Array.isArray(records)) throw new Error(`Backup ${label} must be a list.`)
  if (records.length > MAX_RECORDS) throw new Error(`This backup contains too many ${label}.`)
  if (!records.every(validator)) throw new Error(`Backup contains an invalid ${label.slice(0, -1)} entry.`)
  const ids = records.map((record) => record.id)
  if (new Set(ids).size !== ids.length) throw new Error(`Backup contains duplicate ${label} IDs.`)
  return records
}

export function createBackup(projects, notes = [], milestones = [], exportedAt = new Date().toISOString()) {
  if (!isDate(exportedAt)) throw new Error('Backup date is missing or invalid.')
  return {
    app: 'DevAtlas',
    schemaVersion: 2,
    exportedAt,
    projects: validateRecords(projects, isProject, 'projects'),
    notes: validateRecords(notes, isNote, 'notes'),
    milestones: validateRecords(milestones, isMilestone, 'milestones'),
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
  if (![1, 2].includes(backup.schemaVersion)) throw new Error('This backup version is not supported.')
  if (!isDate(backup.exportedAt)) throw new Error('Backup date is missing or invalid.')

  const projects = validateRecords(backup.projects, isProject, 'projects')
  if (backup.schemaVersion === 1) {
    return { schemaVersion: 1, projects, notes: null, milestones: null }
  }

  return {
    schemaVersion: 2,
    projects,
    notes: validateRecords(backup.notes, isNote, 'notes'),
    milestones: validateRecords(backup.milestones, isMilestone, 'milestones'),
  }
}
