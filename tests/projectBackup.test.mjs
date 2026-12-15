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
  const backup = createBackup([sampleProject])
  backup.projects[0].status = 'Unknown'
  assert.throws(() => parseBackup(JSON.stringify(backup)), /invalid project/)
})

test('restore rejects duplicate project IDs', () => {
  const backup = createBackup([sampleProject, { ...sampleProject, name: 'Duplicate' }])
  assert.throws(() => parseBackup(JSON.stringify(backup)), /duplicate project IDs/)
})
