import test from 'node:test'
import assert from 'node:assert/strict'
import { createKnowledgeNote, loadInitialKnowledgeNotes, loadKnowledgeNotes, saveKnowledgeNotes } from '../src/lib/knowledgeStorage.ts'

const sampleNote = {
  id: 'note-1',
  title: 'React state',
  content: 'State stores values between renders.',
  projectId: 'project-1',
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
    crypto: { randomUUID: () => 'new-note-id' },
  }
  return () => value
}

test('saveKnowledgeNotes stores notes and reports success', () => {
  const read = useStorage()
  assert.equal(saveKnowledgeNotes([sampleNote]), true)
  assert.deepEqual(JSON.parse(read()), [sampleNote])
})

test('loadKnowledgeNotes returns valid notes', () => {
  useStorage(JSON.stringify([sampleNote]))
  assert.deepEqual(loadKnowledgeNotes(), [sampleNote])
})

test('loadKnowledgeNotes safely handles malformed JSON', () => {
  useStorage('{broken')
  assert.deepEqual(loadKnowledgeNotes(), [])
})

test('loadKnowledgeNotes filters invalid records', () => {
  useStorage(JSON.stringify([sampleNote, { ...sampleNote, title: '' }]))
  assert.deepEqual(loadKnowledgeNotes(), [sampleNote])
})

test('storage write failures are reported', () => {
  useStorage(null, true)
  assert.equal(saveKnowledgeNotes([sampleNote]), false)
})

test('createKnowledgeNote creates timestamps and an id', () => {
  useStorage()
  const note = createKnowledgeNote({ title: 'A note', content: 'Details', projectId: 'project-1' })
  assert.equal(note.id, 'new-note-id')
  assert.equal(note.title, 'A note')
  assert.equal(note.createdAt, note.updatedAt)
})


test('initial notes distinguish an empty library from inaccessible storage', () => {
  useStorage()
  assert.deepEqual(loadInitialKnowledgeNotes(), { notes: [], storageAvailable: true })

  useStorage(null, true)
  assert.deepEqual(loadInitialKnowledgeNotes(), { notes: [], storageAvailable: false })
})

test('malformed stored notes are not mistaken for an empty library', () => {
  useStorage('{broken')
  assert.deepEqual(loadInitialKnowledgeNotes(), { notes: [], storageAvailable: false })
})


test('partially invalid notes prevent automatic saving',()=>{
 const raw=JSON.stringify([sampleNote,{id:'bad'}]),read=useStorage(raw)
 const loaded=loadInitialKnowledgeNotes()
 assert.equal(loaded.storageAvailable,false);assert.deepEqual(loaded.notes,[sampleNote]);assert.equal(read(),raw)
})
