import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectStorageCollection, inspectWorkspaceStorage } from '../src/lib/workspaceHealth.mjs'

function storageWith(value, shouldThrow = false) {
  return {
    getItem() {
      if (shouldThrow) throw new Error('blocked')
      return value
    },
  }
}

test('reports a missing collection as safely empty', () => {
  assert.deepEqual(inspectStorageCollection(storageWith(null), 'key', 0), {
    key: 'key', status: 'empty', recordCount: 0, validCount: 0, bytes: 0,
  })
})

test('reports a valid collection and its approximate stored size', () => {
  const raw = JSON.stringify([{ id: 'one' }])
  const result = inspectStorageCollection(storageWith(raw), 'key', 1)
  assert.equal(result.status, 'healthy')
  assert.equal(result.recordCount, 1)
  assert.equal(result.validCount, 1)
  assert.ok(result.bytes > 0)
})

test('detects malformed JSON and non-list values without changing storage', () => {
  assert.equal(inspectStorageCollection(storageWith('{bad'), 'key', 0).status, 'corrupt')
  assert.equal(inspectStorageCollection(storageWith('{}'), 'key', 0).status, 'corrupt')
})

test('detects records rejected by the collection loader', () => {
  const result = inspectStorageCollection(storageWith('[{"id":"ok"},{"id":""}]'), 'key', 1)
  assert.equal(result.status, 'partial')
  assert.equal(result.recordCount, 2)
  assert.equal(result.validCount, 1)
})

test('reports blocked browser storage as unavailable', () => {
  assert.equal(inspectStorageCollection(storageWith(null, true), 'key', 0).status, 'unavailable')
})

test('inspects all three workspace collections', () => {
  const results = inspectWorkspaceStorage(storageWith(null), { projects: 0, notes: 0, milestones: 0 })
  assert.deepEqual(results.map((item) => item.key), [
    'dev-atlas.projects.v1', 'dev-atlas.knowledge.v1', 'dev-atlas.milestones.v1',
  ])
})
