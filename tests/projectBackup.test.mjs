import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackup, parseBackup } from '../src/lib/projectBackup.mjs'

const sampleProject = {
  id: 'project-1',
  name: 'DevAtlas',
  description: 'A developer workspace',
  status: 'In progress',
  technologies: ['React', 'TypeScript'],
  updatedAt: '2026-12-15T10:00:00.000Z',
}
const sampleNote = {
  id: 'note-1',
  title: 'React state',
  content: 'State stores values between renders.',
  projectId: 'project-1',
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
}
const sampleMilestone = {
  id: 'milestone-1',
  projectId: 'project-1',
  title: 'Beta release',
  description: 'Prepare a test build.',
  targetDate: '2026-12-20',
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
}
const exportedAt = '2026-12-15T11:00:00.000Z'

function legacyBackup(projects) {
  return JSON.stringify({ app: 'DevAtlas', schemaVersion: 1, exportedAt, projects })
}

test('version 2 backup round-trips projects, notes, and milestones', () => {
  const backup = createBackup([sampleProject], [sampleNote], [sampleMilestone], exportedAt)
  const restored = parseBackup(JSON.stringify(backup))
  assert.deepEqual(restored, {
    schemaVersion: 2,
    projects: [sampleProject],
    notes: [sampleNote],
    milestones: [sampleMilestone],
  })
})

test('version 2 backup supports empty collections', () => {
  assert.deepEqual(parseBackup(JSON.stringify(createBackup([], [], [], exportedAt))), {
    schemaVersion: 2, projects: [], notes: [], milestones: [],
  })
})

test('restore accepts legacy version 1 project-only backups', () => {
  assert.deepEqual(parseBackup(legacyBackup([sampleProject])), {
    schemaVersion: 1, projects: [sampleProject], notes: null, milestones: null,
  })
})

test('restore rejects invalid JSON and unsupported versions', () => {
  assert.throws(() => parseBackup('{not json'), /valid JSON/)
  const backup = createBackup([], [], [], exportedAt)
  backup.schemaVersion = 99
  assert.throws(() => parseBackup(JSON.stringify(backup)), /not supported/)
})

test('restore rejects invalid project, note, and milestone records', () => {
  const valid = createBackup([sampleProject], [sampleNote], [sampleMilestone], exportedAt)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, projects: [{ ...sampleProject, status: 'Unknown' }] })), /invalid project/)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, notes: [{ ...sampleNote, title: '' }] })), /invalid note/)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, milestones: [{ ...sampleMilestone, targetDate: '2026-02-30' }] })), /invalid milestone/)
})

test('restore rejects duplicate IDs within each collection', () => {
  const valid = createBackup([sampleProject], [sampleNote], [sampleMilestone], exportedAt)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, notes: [sampleNote, { ...sampleNote, title: 'Duplicate' }] })), /duplicate notes IDs/)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, milestones: [sampleMilestone, { ...sampleMilestone, title: 'Duplicate' }] })), /duplicate milestones IDs/)
})

test('restore rejects invalid export timestamps and oversized collections', () => {
  const valid = createBackup([], [], [], exportedAt)
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, exportedAt: 'yesterday' })), /date is missing or invalid/)
  assert.throws(() => createBackup(Array.from({ length: 1001 }, (_, index) => ({ ...sampleProject, id: `p-${index}` })), [], [], exportedAt), /too many projects/)
})
