import test from 'node:test'
import assert from 'node:assert/strict'
import { hasStoredWorkspace, loadInitialWorkspace, loadProjects, saveProjects } from '../src/lib/projectStorage.ts'

const sampleProject = {
  id: 'project-1',
  name: 'DevAtlas',
  description: 'A developer workspace',
  status: 'In progress',
  technologies: ['React', 'TypeScript'],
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
  }
  return () => value
}

test('saveProjects stores the project list and reports success', () => {
  const read = useStorage()
  assert.equal(saveProjects([sampleProject]), true)
  assert.deepEqual(JSON.parse(read()), [sampleProject])
})

test('loadProjects returns valid stored projects', () => {
  useStorage(JSON.stringify([sampleProject]))
  assert.deepEqual(loadProjects(), [sampleProject])
})

test('loadProjects safely ignores malformed JSON', () => {
  useStorage('{broken')
  assert.deepEqual(loadProjects(), [])
})

test('loadProjects filters invalid project records', () => {
  useStorage(JSON.stringify([sampleProject, { ...sampleProject, status: 'Unknown' }]))
  assert.deepEqual(loadProjects(), [sampleProject])
})

test('hasStoredWorkspace distinguishes an empty saved workspace from no workspace', () => {
  useStorage('[]')
  assert.equal(hasStoredWorkspace(), true)
  useStorage()
  assert.equal(hasStoredWorkspace(), false)
})

test('storage read failures are unknown, not a new workspace', () => {
  useStorage(null, true)
  assert.equal(hasStoredWorkspace(), null)
})

test('initial workspace uses starter projects only when storage confirms a new install', () => {
  const starters = [sampleProject]
  useStorage()
  assert.deepEqual(loadInitialWorkspace(starters), { projects: starters, storageAvailable: true })

  useStorage('[]')
  assert.deepEqual(loadInitialWorkspace(starters), { projects: [], storageAvailable: true })
})

test('unavailable storage starts safely without demo data or automatic persistence', () => {
  useStorage(null, true)
  assert.deepEqual(loadInitialWorkspace([sampleProject]), { projects: [], storageAvailable: false })
})

test('malformed stored workspace is not mistaken for a new installation', () => {
  useStorage('{broken')
  assert.deepEqual(loadInitialWorkspace([sampleProject]), { projects: [], storageAvailable: false })
})

test('storage write failures are reported instead of being silently treated as saved', () => {
  useStorage(null, true)
  assert.equal(saveProjects([sampleProject]), false)
  assert.equal(loadProjects().length, 0)
  assert.equal(hasStoredWorkspace(), null)
})


test('partial project collection pauses automatic persistence and preserves originals', () => {
  const raw=JSON.stringify([sampleProject,{id:'invalid',name:'Recovered later'}])
  const read=useStorage(raw)
  const initial=loadInitialWorkspace([])
  assert.equal(initial.storageAvailable,false)
  assert.deepEqual(initial.projects,[sampleProject])
  assert.equal(read(),raw)
})
