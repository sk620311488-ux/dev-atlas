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

function rawBackup(projects) {
  return JSON.stringify({
    app: 'DevAtlas',
    schemaVersion: 1,
    exportedAt: '2026-12-15T11:00:00.000Z',
    projects,
  })
}

test('backup can be exported and restored without changing project data', () => {
  const backup = createBackup([sampleProject], '2026-12-15T11:00:00.000Z')
  const restored = parseBackup(JSON.stringify(backup))
  assert.deepEqual(restored, [sampleProject])
})

test('restore rejects invalid JSON', () => {
  assert.throws(() => parseBackup('{not json'), /valid JSON/)
})

test('restore rejects unsupported backup versions', () => {
  const backup = createBackup([sampleProject])
  backup.schemaVersion = 99
  assert.throws(() => parseBackup(JSON.stringify(backup)), /not supported/)
})

test('restore rejects invalid project records', () => {
  assert.throws(() => parseBackup(rawBackup([{ ...sampleProject, status: 'Unknown' }])), /invalid project/)
})

test('restore rejects duplicate project IDs', () => {
  assert.throws(
    () => parseBackup(rawBackup([sampleProject, { ...sampleProject, name: 'Duplicate' }])),
    /duplicate project IDs/,
  )
})

test('restore supports an intentionally empty workspace', () => {
  assert.deepEqual(parseBackup(rawBackup([])), [])
})
