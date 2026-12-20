import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildIncrementalScanPlan,
  clearIncrementalScanCache,
  INCREMENTAL_SCAN_KEY,
  loadIncrementalScanCache,
  mergeIncrementalSymbolCache,
  saveIncrementalScanCache,
} from '../src/lib/incrementalScan.mjs'

const descriptor = (path, size = 20, lastModified = 100) => ({ path, language: 'python', size, lastModified })
const symbol = (path, name) => ({ id: path + ':1:function:' + name, name, kind: 'function', language: 'python', path, line: 1, signature: 'def ' + name + '():' })
const cached = (file, name) => ({ ...file, symbols: [symbol(file.path, name)] })

test('classifies new, changed, unchanged and deleted files', () => {
  const previous = { files: [cached(descriptor('same.py'), 'same'), cached(descriptor('edit.py'), 'old'), cached(descriptor('gone.py'), 'gone')] }
  const plan = buildIncrementalScanPlan(previous, [descriptor('same.py'), descriptor('edit.py', 25), descriptor('new.py')])
  assert.deepEqual(plan.newFiles.map((file) => file.path), ['new.py'])
  assert.deepEqual(plan.changedFiles.map((file) => file.path), ['edit.py'])
  assert.deepEqual(plan.unchangedFiles.map((file) => file.path), ['same.py'])
  assert.deepEqual(plan.deletedFiles.map((file) => file.path), ['gone.py'])
})

test('force full scan marks all current files for analysis', () => {
  const previous = { files: [cached(descriptor('same.py'), 'same')] }
  const plan = buildIncrementalScanPlan(previous, [descriptor('same.py'), descriptor('new.py')], true)
  assert.equal(plan.unchangedFiles.length, 0)
  assert.deepEqual(plan.changedFiles.map((file) => file.path), ['same.py'])
  assert.deepEqual(plan.newFiles.map((file) => file.path), ['new.py'])
})

test('reuses unchanged symbols, replaces changed symbols and removes deleted symbols', () => {
  const previous = { files: [cached(descriptor('same.py'), 'same'), cached(descriptor('edit.py'), 'old'), cached(descriptor('gone.py'), 'gone')] }
  const plan = buildIncrementalScanPlan(previous, [descriptor('same.py'), descriptor('edit.py', 25)])
  const result = mergeIncrementalSymbolCache(previous, plan, [{ ...descriptor('edit.py', 25), symbols: [symbol('edit.py', 'fresh')] }])
  assert.deepEqual(result.symbols.map((item) => item.name), ['fresh', 'same'])
  assert.equal(result.files.some((file) => file.path === 'gone.py'), false)
  assert.equal(result.summary.totalSymbols, 2)
})

test('does not retain stale symbols when a changed file could not be scanned', () => {
  const previous = { files: [cached(descriptor('edit.py'), 'old')] }
  const plan = buildIncrementalScanPlan(previous, [descriptor('edit.py', 25)])
  const result = mergeIncrementalSymbolCache(previous, plan, [])
  assert.equal(result.symbols.length, 0)
})

test('persists and clears the incremental cache safely', () => {
  let value = null
  const storage = {
    getItem(key) { assert.equal(key, INCREMENTAL_SCAN_KEY); return value },
    setItem(key, next) { assert.equal(key, INCREMENTAL_SCAN_KEY); value = next },
    removeItem(key) { assert.equal(key, INCREMENTAL_SCAN_KEY); value = null },
  }
  const file = cached(descriptor('main.py'), 'main')
  const plan = buildIncrementalScanPlan(null, [descriptor('main.py')])
  const cache = mergeIncrementalSymbolCache(null, plan, [file])
  assert.equal(saveIncrementalScanCache(cache, storage), true)
  assert.deepEqual(loadIncrementalScanCache(storage), cache)
  assert.equal(clearIncrementalScanCache(storage), true)
  assert.equal(loadIncrementalScanCache(storage), null)
})

test('handles unavailable and malformed cache storage', () => {
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
  assert.equal(loadIncrementalScanCache(blocked), null)
  assert.equal(saveIncrementalScanCache({ schemaVersion: 1, indexedAt: new Date().toISOString(), files: [], symbols: [], summary: {} }, blocked), false)
  assert.equal(clearIncrementalScanCache(blocked), false)
  assert.equal(loadIncrementalScanCache({ getItem() { return '{bad' } }), null)
})
