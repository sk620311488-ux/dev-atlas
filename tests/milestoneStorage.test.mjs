import test from 'node:test'
import assert from 'node:assert/strict'
import { createMilestone, loadInitialMilestones, saveMilestones } from '../src/lib/milestoneStorage.ts'

const sample = {
  id: 'milestone-1',
  projectId: 'project-1',
  title: 'Beta release',
  description: 'Prepare a test build.',
  targetDate: '2026-12-20',
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
}

function useStorage(initialValue = null, shouldThrow = false) {
  let value = initialValue
  globalThis.window = {
    localStorage: {
      getItem() {
        if (shouldThrow) throw new Error('Storage unavailable')
        return value
      },
      setItem(_key, nextValue) {
        if (shouldThrow) throw new Error('Storage unavailable')
        value = nextValue
      },
    },
    crypto: { randomUUID: () => 'new-milestone-id' },
  }
  return () => value
}

test('loads valid milestones and distinguishes an empty timeline', () => {
  useStorage(JSON.stringify([sample]))
  assert.deepEqual(loadInitialMilestones(), { milestones: [sample], storageAvailable: true })
  useStorage()
  assert.deepEqual(loadInitialMilestones(), { milestones: [], storageAvailable: true })
})

test('does not treat malformed or inaccessible storage as an empty timeline', () => {
  useStorage('{broken')
  assert.deepEqual(loadInitialMilestones(), { milestones: [], storageAvailable: false })
  useStorage(null, true)
  assert.deepEqual(loadInitialMilestones(), { milestones: [], storageAvailable: false })
})

test('filters invalid milestone records', () => {
  useStorage(JSON.stringify([sample, { ...sample, targetDate: 'next week' }]))
  assert.deepEqual(loadInitialMilestones(), { milestones: [sample], storageAvailable: false })
})

test('rejects impossible calendar dates', () => {
  const invalid = { ...sample, targetDate: '2026-02-30' }
  useStorage(JSON.stringify([invalid]))
  assert.deepEqual(loadInitialMilestones(), { milestones: [], storageAvailable: false })
})

test('reports storage write failures', () => {
  useStorage(null, true)
  assert.equal(saveMilestones([sample]), false)
})

test('creates a milestone with an id and timestamps', () => {
  useStorage()
  const result = createMilestone({ projectId: 'project-1', title: 'Beta', description: '', targetDate: '2026-12-20' })
  assert.equal(result.id, 'new-milestone-id')
  assert.equal(result.createdAt, result.updatedAt)
  assert.equal(result.targetDate, '2026-12-20')
})


test('partially invalid milestones prevent automatic saving',()=>{
 const raw=JSON.stringify([sample,{id:'bad'}]),read=useStorage(raw)
 const loaded=loadInitialMilestones()
 assert.equal(loaded.storageAvailable,false);assert.deepEqual(loaded.milestones,[sample]);assert.equal(read(),raw)
})
