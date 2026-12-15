import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTechnologyInventory } from '../src/lib/technologyInventory.mjs'

test('groups a technology across projects without case duplicates', () => {
  const result = buildTechnologyInventory([
    { id: '1', name: 'Alpha', technologies: ['React', 'TypeScript', 'react'] },
    { id: '2', name: 'Beta', technologies: ['react', 'Vite'] },
  ])
  const react = result.find((item) => item.key === 'react')
  assert.equal(result.length, 3)
  assert.equal(react.projects.length, 2)
  assert.equal(react.category, 'Framework')
})

test('trims empty values and duplicate entries within one project', () => {
  const result = buildTechnologyInventory([
    { id: '1', name: 'Alpha', technologies: ['  Dart ', '', 'Dart'] },
  ])
  assert.equal(result.length, 1)
  assert.equal(result[0].name, 'Dart')
  assert.equal(result[0].projects.length, 1)
})

test('returns an empty inventory when no projects have technologies', () => {
  assert.deepEqual(buildTechnologyInventory([{ id: '1', name: 'Empty', technologies: [] }]), [])
})

test('sorts technologies alphabetically', () => {
  const result = buildTechnologyInventory([
    { id: '1', name: 'Alpha', technologies: ['Vite', 'Dart'] },
  ])
  assert.deepEqual(result.map((item) => item.name), ['Dart', 'Vite'])
})
