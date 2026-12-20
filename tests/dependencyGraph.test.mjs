import test from 'node:test'
import assert from 'node:assert/strict'
import { buildDependencyGraph, buildDependencyGraphFromCache, clearDependencyImportCache, extractDependencyImports, loadDependencyImportCache, mergeDependencyImportCache, saveDependencyImportCache } from '../src/lib/dependencyGraph.mjs'
import { buildIncrementalScanPlan } from '../src/lib/incrementalScan.mjs'

test('resolves Python import and from-import to selected local files', () => {
  const graph = buildDependencyGraph([
    { path: 'app.py', language: 'python', content: 'import helpers\nfrom models import User\n' },
    { path: 'helpers.py', language: 'python', content: 'def run():\n    pass\n' },
    { path: 'models/__init__.py', language: 'python', content: '' },
    { path: 'models/User.py', language: 'python', content: '' },
  ])
  assert.deepEqual(graph.edges.map((edge) => [edge.from, edge.to]), [
    ['app.py', 'helpers.py'],
    ['app.py', 'models/User.py'],
  ])
  assert.ok(graph.edges.every((edge) => edge.status === 'verified' && edge.evidence.line > 0))
})

test('resolves Python relative imports from package directories', () => {
  const graph = buildDependencyGraph([
    { path: 'pkg/__init__.py', language: 'python', content: 'from . import utils\n' },
    { path: 'pkg/utils.py', language: 'python', content: '' },
  ])
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].to, 'pkg/utils.py')
})

test('resolves nested Python relative imports from the current package', () => {
  const graph = buildDependencyGraph([
    { path: 'pkg/sub/module.py', language: 'python', content: 'from . import sibling\nfrom .. import rootmod\n' },
    { path: 'pkg/sub/sibling.py', language: 'python', content: '' },
    { path: 'pkg/rootmod.py', language: 'python', content: '' },
  ])
  assert.deepEqual(graph.edges.map((edge) => edge.to), ['pkg/sub/sibling.py', 'pkg/rootmod.py'])
})

test('resolves Dart relative and same-package imports', () => {
  const graph = buildDependencyGraph([
    { path: 'lib/main.dart', language: 'dart', content: "import 'pages/home.dart';\nimport 'package:sample_app/models/user.dart';\nimport 'dart:async';" },
    { path: 'lib/pages/home.dart', language: 'dart', content: '' },
    { path: 'lib/models/user.dart', language: 'dart', content: '' },
  ], { packageName: 'sample_app' })
  assert.deepEqual(graph.edges.map((edge) => edge.to), ['lib/pages/home.dart', 'lib/models/user.dart'])
  assert.equal(graph.unresolved.length, 1)
  assert.equal(graph.unresolved[0].reason, 'external-or-unmatched-package')
})

test('does not invent edges for imports absent from selected files', () => {
  const graph = buildDependencyGraph([{ path: 'main.py', language: 'python', content: 'import os\nimport not_in_repo\n' }])
  assert.equal(graph.edges.length, 0)
  assert.equal(graph.unresolved.length, 2)
})

test('records import direction and exact source line evidence', () => {
  const graph = buildDependencyGraph([
    { path: 'src/a.py', language: 'python', content: '# header\nimport b\n' },
    { path: 'src/b.py', language: 'python', content: '' },
  ])
  assert.equal(graph.edges[0].from, 'src/a.py')
  assert.equal(graph.edges[0].to, 'src/b.py')
  assert.equal(graph.edges[0].line, 2)
  assert.deepEqual(graph.edges[0].evidence, { path: 'src/a.py', line: 2 })
})

test('reuses cached imports for unchanged files and refreshes changed files', () => {
  const old = { path: 'a.py', language: 'python', size: 12, lastModified: 1, imports: [{ specifier: 'old', line: 1, statement: 'import old', kind: 'import' }] }
  const previous = { schemaVersion: 1, files: [old] }
  const plan = buildIncrementalScanPlan(previous, [
    { path: 'a.py', language: 'python', size: 12, lastModified: 1 },
    { path: 'b.py', language: 'python', size: 12, lastModified: 2 },
  ])
  const parsed = extractDependencyImports({ path: 'b.py', language: 'python', content: 'import a' })
  const cache = mergeDependencyImportCache(previous, plan, [{ ...parsed, size: 12, lastModified: 2 }])
  assert.deepEqual(cache.files.map((file) => file.path), ['a.py', 'b.py'])
  assert.equal(cache.files[0].imports[0].specifier, 'old')
  assert.equal(cache.files[1].imports[0].specifier, 'a')
  assert.equal(buildDependencyGraphFromCache(cache).summary.filesAnalysed, 2)
})

test('deletes cached imports for files removed from the selected project', () => {
  const previous = { schemaVersion: 1, files: [{ path: 'gone.py', language: 'python', size: 1, lastModified: 1, imports: [] }] }
  const plan = buildIncrementalScanPlan(previous, [])
  const cache = mergeDependencyImportCache(previous, plan, [])
  assert.equal(cache.files.length, 0)
})

test('persists dependency metadata safely', () => {
  let value = null
  const storage = { getItem: () => value, setItem: (_key, next) => { value = next }, removeItem: () => { value = null } }
  const cache = { schemaVersion: 1, files: [{ path: 'main.py', language: 'python', size: 1, lastModified: 1, imports: [] }] }
  assert.equal(saveDependencyImportCache(cache, storage), true)
  assert.deepEqual(loadDependencyImportCache(storage), cache)
  assert.equal(clearDependencyImportCache(storage), true)
  assert.equal(loadDependencyImportCache(storage), null)
})


test('does not resolve package imports as internal when the repository package name is unknown', () => {
  const graph = buildDependencyGraph([
    { path: 'lib/main.dart', language: 'dart', content: "import 'package:another_package/models/user.dart';" },
    { path: 'lib/models/user.dart', language: 'dart', content: '' },
  ])
  assert.equal(graph.edges.length, 0)
  assert.equal(graph.unresolved.length, 1)
  assert.equal(graph.unresolved[0].reason, 'external-or-unmatched-package')
})


test('retains the Dart package name so verified package imports survive reload', () => {
  let value = null
  const storage = { getItem: () => value, setItem: (_key, next) => { value = next }, removeItem: () => { value = null } }
  const source = [
    { path: 'lib/main.dart', language: 'dart', content: "import 'package:sample_app/models/user.dart';" },
    { path: 'lib/models/user.dart', language: 'dart', content: '' },
  ]
  const imports = source.map((file) => {
    const parsed = extractDependencyImports(file)
    return { ...parsed, size: file.content.length, lastModified: 1 }
  })
  const cache = { schemaVersion: 1, packageName: 'sample_app', files: imports }
  assert.equal(saveDependencyImportCache(cache, storage), true)
  const restored = loadDependencyImportCache(storage)
  const graph = buildDependencyGraphFromCache(restored)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].to, 'lib/models/user.dart')
})
