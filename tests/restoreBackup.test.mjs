import test from 'node:test'
import assert from 'node:assert/strict'
import { restoreBackupData } from '../src/lib/restoreBackup.mjs'

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
    removeItem(key) { values.delete(key) },
    values,
  }
}

const backupV2 = {
  schemaVersion: 2,
  projects: [{ id: 'p1' }],
  notes: [{ id: 'n1' }],
  milestones: [{ id: 'm1' }],
}

test('restores all three collections from a version 2 backup', () => {
  const storage = makeStorage()
  assert.deepEqual(restoreBackupData(backupV2, storage), { restoredCollections: 3 })
  assert.deepEqual(JSON.parse(storage.getItem('dev-atlas.projects.v1')), backupV2.projects)
  assert.deepEqual(JSON.parse(storage.getItem('dev-atlas.knowledge.v1')), backupV2.notes)
  assert.deepEqual(JSON.parse(storage.getItem('dev-atlas.milestones.v1')), backupV2.milestones)
})

test('legacy version 1 restore changes projects but preserves notes and milestones', () => {
  const storage = makeStorage({
    'dev-atlas.knowledge.v1': '[{"id":"existing-note"}]',
    'dev-atlas.milestones.v1': '[{"id":"existing-milestone"}]',
  })
  const backup = { schemaVersion: 1, projects: [{ id: 'legacy-project' }] }
  assert.deepEqual(restoreBackupData(backup, storage), { restoredCollections: 1 })
  assert.equal(storage.getItem('dev-atlas.projects.v1'), JSON.stringify(backup.projects))
  assert.equal(storage.getItem('dev-atlas.knowledge.v1'), '[{"id":"existing-note"}]')
  assert.equal(storage.getItem('dev-atlas.milestones.v1'), '[{"id":"existing-milestone"}]')
})

test('rolls back previous collections if a storage write fails', () => {
  const storage = makeStorage({
    'dev-atlas.projects.v1': '[{"id":"old-project"}]',
    'dev-atlas.knowledge.v1': '[{"id":"old-note"}]',
    'dev-atlas.milestones.v1': '[{"id":"old-milestone"}]',
  })
  const originalSet = storage.setItem
  let failed = false
  storage.setItem = (key, value) => {
    if (key === 'dev-atlas.milestones.v1' && !failed) {
      failed = true
      throw new Error('Quota exceeded')
    }
    originalSet(key, value)
  }

  assert.throws(() => restoreBackupData(backupV2, storage), /could not be completed/)
  assert.equal(storage.getItem('dev-atlas.projects.v1'), '[{"id":"old-project"}]')
  assert.equal(storage.getItem('dev-atlas.knowledge.v1'), '[{"id":"old-note"}]')
  assert.equal(storage.getItem('dev-atlas.milestones.v1'), '[{"id":"old-milestone"}]')
})
