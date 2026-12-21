import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRepositoryIndex,
  clearRepositoryIndex,
  loadRepositoryIndex,
  REPOSITORY_INDEX_KEY,
  saveRepositoryIndex,
} from '../src/lib/repositoryIndex.mjs'

const fixedDate = '2026-12-17T12:00:00.000Z'

test('indexes Dart and Flutter files plus the pubspec manifest', () => {
  const index = buildRepositoryIndex([
    { name: 'pubspec.yaml', webkitRelativePath: 'my_flutter_app/pubspec.yaml', size: 120 },
    { name: 'main.dart', webkitRelativePath: 'my_flutter_app/lib/main.dart', size: 400 },
    { name: 'home.dart', webkitRelativePath: 'my_flutter_app/lib/home.dart', size: 250 },
    { name: 'notes.md', webkitRelativePath: 'my_flutter_app/notes.md', size: 50 },
  ], fixedDate)

  assert.equal(index.repositoryName, 'my_flutter_app')
  assert.equal(index.projectType, 'flutter')
  assert.equal(index.summary.dartFiles, 2)
  assert.equal(index.summary.manifestFiles, 1)
  assert.deepEqual(index.files.map((file) => file.path), [
    'my_flutter_app/lib/home.dart',
    'my_flutter_app/lib/main.dart',
    'my_flutter_app/pubspec.yaml',
  ])
})

test('recognises a Python project from source and project manifests', () => {
  const index = buildRepositoryIndex([
    { name: 'main.py', relativePath: 'sample/main.py' },
    { name: 'pyproject.toml', relativePath: 'sample/pyproject.toml' },
  ], fixedDate)

  assert.equal(index.projectType, 'python')
  assert.equal(index.summary.pythonFiles, 1)
  assert.equal(index.summary.manifestFiles, 1)
})

test('recognises repositories containing both supported languages', () => {
  const index = buildRepositoryIndex([
    { name: 'app.dart', relativePath: 'repo/app.dart' },
    { name: 'worker.py', relativePath: 'repo/worker.py' },
  ], fixedDate)
  assert.equal(index.projectType, 'mixed')
})

test('ignores generated folders, unsupported files, and duplicate paths', () => {
  const index = buildRepositoryIndex([
    { name: 'main.dart', relativePath: 'repo/lib/main.dart' },
    { name: 'generated.dart', relativePath: 'repo/.dart_tool/generated.dart' },
    { name: 'cache.py', relativePath: 'repo/__pycache__/cache.py' },
    { name: 'vendor.py', relativePath: 'repo/venv/lib/vendor.py' },
    { name: 'readme.md', relativePath: 'repo/README.md' },
    { name: 'main.dart', relativePath: 'repo/lib/main.dart' },
  ], fixedDate)

  assert.equal(index.files.length, 1)
  assert.equal(index.summary.ignoredCount, 5)
})

test('rejects unsafe relative paths and sorts files deterministically', () => {
  const index = buildRepositoryIndex([
    { name: 'b.py', relativePath: 'repo/z/b.py' },
    { name: 'escape.py', relativePath: '../escape.py' },
    { name: 'a.dart', relativePath: 'repo/a/a.dart' },
  ], fixedDate)

  assert.deepEqual(index.files.map((file) => file.path), ['repo/a/a.dart', 'repo/z/b.py'])
})

test('stores and reloads a valid metadata index', () => {
  let value = null
  const storage = {
    getItem(key) { assert.equal(key, REPOSITORY_INDEX_KEY); return value },
    setItem(key, next) { assert.equal(key, REPOSITORY_INDEX_KEY); value = next },
    removeItem(key) { assert.equal(key, REPOSITORY_INDEX_KEY); value = null },
  }
  const index = buildRepositoryIndex([{ name: 'main.py', relativePath: 'repo/main.py' }], fixedDate)
  assert.equal(saveRepositoryIndex(index, storage), true)
  assert.deepEqual(loadRepositoryIndex(storage), index)
  assert.equal(clearRepositoryIndex(storage), true)
  assert.equal(loadRepositoryIndex(storage), null)
})

test('handles unavailable or malformed storage safely', () => {
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
  assert.equal(loadRepositoryIndex(blocked), null)
  assert.equal(saveRepositoryIndex(buildRepositoryIndex([]), blocked), false)
  assert.equal(clearRepositoryIndex(blocked), false)
  assert.equal(loadRepositoryIndex({ getItem() { return '{bad' } }), null)
})

test('treats setup.py as a Python project manifest', () => {
  const index = buildRepositoryIndex([
    { name: 'setup.py', relativePath: 'sample/setup.py' },
  ], fixedDate)
  assert.equal(index.projectType, 'python')
  assert.equal(index.summary.pythonFiles, 0)
  assert.equal(index.summary.manifestFiles, 1)
  assert.equal(index.files[0].kind, 'manifest')
})

test('rejects malformed saved indexes instead of exposing invalid UI data', () => {
  const malformed = {
    schemaVersion: 1,
    repositoryName: 'repo',
    indexedAt: fixedDate,
    projectType: 'flutter',
    files: [],
    summary: { totalFiles: 'not-a-count' },
  }
  const storage = { getItem() { return JSON.stringify(malformed) } }
  assert.equal(loadRepositoryIndex(storage), null)
})


test('indexes all seven supported source languages and common ecosystem manifests', () => {
  const index = buildRepositoryIndex([
    { name: 'main.dart', relativePath: 'repo/lib/main.dart' },
    { name: 'worker.py', relativePath: 'repo/app/worker.py' },
    { name: 'app.ts', relativePath: 'repo/src/app.ts' },
    { name: 'view.tsx', relativePath: 'repo/src/view.tsx' },
    { name: 'helper.js', relativePath: 'repo/src/helper.js' },
    { name: 'Main.java', relativePath: 'repo/src/Main.java' },
    { name: 'main.go', relativePath: 'repo/cmd/main.go' },
    { name: 'lib.rs', relativePath: 'repo/src/lib.rs' },
    { name: 'package.json', relativePath: 'repo/package.json' },
    { name: 'go.mod', relativePath: 'repo/go.mod' },
    { name: 'Cargo.toml', relativePath: 'repo/Cargo.toml' },
  ], fixedDate)
  assert.equal(index.projectType, 'mixed')
  assert.equal(index.summary.dartFiles, 1)
  assert.equal(index.summary.pythonFiles, 1)
  assert.equal(index.summary.otherSourceFiles, 6)
  assert.equal(index.summary.manifestFiles, 3)
  assert.deepEqual(new Set(index.files.filter((file) => file.kind === 'source').map((file) => file.language)), new Set(['dart', 'python', 'typescript', 'javascript', 'java', 'go', 'rust']))
})
