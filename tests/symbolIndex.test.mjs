import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSymbolIndex,
  MAX_INDEXED_SYMBOLS,
  clearSymbolIndex,
  extractSymbolsFromSource,
  loadSymbolIndex,
  REPOSITORY_SYMBOLS_KEY,
  saveSymbolIndex,
} from '../src/lib/symbolIndex.mjs'

test('extracts Python classes, top-level functions, async functions and class methods', () => {
  const source = [
    'class Student:',
    '    def __init__(self, name):',
    '        self.name = name',
    '    async def study(self):',
    '        return True',
    '',
    'def main():',
    '    pass',
  ].join('\n')
  const symbols = extractSymbolsFromSource(source, { path: 'app/main.py', language: 'python' })
  assert.deepEqual(symbols.map((item) => [item.kind, item.name, item.line]), [
    ['class', 'Student', 1],
    ['method', '__init__', 2],
    ['method', 'study', 4],
    ['function', 'main', 7],
  ])
})

test('extracts Dart classes, enums, mixins, typedefs, functions and methods', () => {
  const source = [
    'class Student {',
    '  String getName() {',
    '    return "A";',
    '  }',
    '}',
    'enum Level { beginner, advanced }',
    'mixin Logger {}',
    'typedef Callback = void Function();',
    'void main() {',
    '  print("hello");',
    '}',
  ].join('\n')
  const symbols = extractSymbolsFromSource(source, { path: 'lib/main.dart', language: 'dart' })
  assert.deepEqual(symbols.map((item) => [item.kind, item.name, item.line]), [
    ['class', 'Student', 1],
    ['method', 'getName', 2],
    ['enum', 'Level', 6],
    ['mixin', 'Logger', 7],
    ['typedef', 'Callback', 8],
    ['function', 'main', 9],
  ])
})

test('does not treat ordinary calls or comments as declarations', () => {
  const source = [
    '# def hidden():',
    'print("hello")',
    'def visible():',
    '    return 1',
  ].join('\n')
  const symbols = extractSymbolsFromSource(source, { path: 'app.py', language: 'python' })
  assert.deepEqual(symbols.map((item) => item.name), ['visible'])
})

test('builds a bounded symbol index without retaining source content', () => {
  const index = buildSymbolIndex([
    { path: 'main.py', language: 'python', content: 'def run():\n    pass' },
    { path: 'app.dart', language: 'dart', content: 'class App {}' },
  ], '2026-12-17T12:00:00.000Z')
  assert.equal(index.summary.totalSymbols, 2)
  assert.equal(index.summary.scannedFiles, 2)
  assert.equal(JSON.stringify(index).includes('    pass'), false)
  assert.equal(JSON.stringify(index).includes('return'), false)
})

test('persists and clears symbol metadata safely', () => {
  let value = null
  const storage = {
    getItem(key) { assert.equal(key, REPOSITORY_SYMBOLS_KEY); return value },
    setItem(key, next) { assert.equal(key, REPOSITORY_SYMBOLS_KEY); value = next },
    removeItem(key) { assert.equal(key, REPOSITORY_SYMBOLS_KEY); value = null },
  }
  const index = buildSymbolIndex([{ path: 'main.py', language: 'python', content: 'def main(): pass' }])
  assert.equal(saveSymbolIndex(index, storage), true)
  assert.deepEqual(loadSymbolIndex(storage), index)
  assert.equal(clearSymbolIndex(storage), true)
  assert.equal(loadSymbolIndex(storage), null)
})

test('handles blocked and malformed symbol storage', () => {
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
  assert.equal(loadSymbolIndex(blocked), null)
  assert.equal(saveSymbolIndex(buildSymbolIndex([]), blocked), false)
  assert.equal(clearSymbolIndex(blocked), false)
  assert.equal(loadSymbolIndex({ getItem() { return '{bad' } }), null)
})

test('skips source files over the per-file size limit and caps total source bytes', () => {
  const large = 'x'.repeat(2 * 1024 * 1024 + 1)
  const index = buildSymbolIndex([
    { path: 'large.py', language: 'python', content: large },
    { path: 'small.py', language: 'python', content: 'def small(): pass' },
  ])
  assert.equal(index.summary.skippedFiles, 1)
  assert.equal(index.summary.scannedFiles, 1)
  assert.equal(index.symbols[0].name, 'small')
})

test('classifies nested Python functions as functions rather than class methods', () => {
  const source = [
    'class Service:',
    '    def run(self):',
    '        def helper():',
    '            return True',
    '        return helper()',
    '    def stop(self):',
    '        pass',
  ].join('\n')
  const symbols = extractSymbolsFromSource(source, { path: 'service.py', language: 'python' })
  assert.deepEqual(symbols.map((item) => [item.name, item.kind]), [
    ['Service', 'class'],
    ['run', 'method'],
    ['helper', 'function'],
    ['stop', 'method'],
  ])
})


test('keeps browser persistence bounded while allowing an explicit larger MCP build budget', () => {
  assert.equal(MAX_INDEXED_SYMBOLS, 10000)
  const source = Array.from({ length: 4 }, (_, index) => 'def task' + index + '(): pass').join('\\n')
  const browserIndex = buildSymbolIndex([{ path: 'tasks.py', language: 'python', content: source }])
  const mcpIndex = buildSymbolIndex([{ path: 'tasks.py', language: 'python', content: source }], undefined, 2)
  assert.equal(browserIndex.symbols.length, 4)
  assert.equal(mcpIndex.symbols.length, 2)
  assert.equal(mcpIndex.summary.truncated, true)
})
