import test from 'node:test'
import assert from 'node:assert/strict'
import { buildDependencyGraph } from '../src/lib/dependencyGraph.mjs'

test('resolves Python import and from-import to selected local files', () => {
  const graph = buildDependencyGraph([
    { path: 'app.py', language: 'python', content: 'import helpers\nfrom models import User\n' },
    { path: 'helpers.py', language: 'python', content: 'def run():\n    pass\n' },
    { path: 'models/__init__.py', language: 'python', content: '' },
    { path: 'models/User.py', language: 'python', content: '' },
  ])
  assert.deepEqual(graph.edges.map((edge) => [edge.from, edge.to]), [
    ['app.py', 'helpers.py'],
    ['app.py', 'models/__init__.py'],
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

test('resolves Dart relative and package imports inside selected project', () => {
  const graph = buildDependencyGraph([
    { path: 'lib/main.dart', language: 'dart', content: "import 'pages/home.dart';\nimport 'package:sample_app/models/user.dart';\nimport 'dart:async';" },
    { path: 'lib/pages/home.dart', language: 'dart', content: '' },
    { path: 'lib/models/user.dart', language: 'dart', content: '' },
  ], { packageName: 'sample_app' })
  assert.deepEqual(graph.edges.map((edge) => edge.to), ['lib/models/user.dart', 'lib/pages/home.dart'])
  assert.equal(graph.unresolved.length, 1)
  assert.equal(graph.unresolved[0].reason, 'external-or-unmatched-package')
})

test('does not create edges for missing or external imports', () => {
  const graph = buildDependencyGraph([
    { path: 'main.py', language: 'python', content: 'import os\nimport not_in_repo\n' },
  ])
  assert.equal(graph.edges.length, 0)
  assert.equal(graph.unresolved.length, 2)
})

test('keeps import direction and source line evidence', () => {
  const graph = buildDependencyGraph([
    { path: 'src/a.py', language: 'python', content: '# header\nimport b\n' },
    { path: 'src/b.py', language: 'python', content: '' },
  ])
  assert.equal(graph.edges[0].from, 'src/a.py')
  assert.equal(graph.edges[0].to, 'src/b.py')
  assert.equal(graph.edges[0].line, 2)
  assert.equal(graph.edges[0].evidence.path, 'src/a.py')
})

test('normalises relative paths without escaping the selected repository', () => {
  const graph = buildDependencyGraph([
    { path: 'src/main.dart', language: 'dart', content: "import '../../outside.dart';" },
    { path: 'outside.dart', language: 'dart', content: '' },
  ])
  assert.equal(graph.edges.length, 0)
})

test('ignores comments and unsupported source records', () => {
  const graph = buildDependencyGraph([
    { path: 'main.py', language: 'python', content: '# import fake\n' },
    { path: 'notes.txt', language: 'python', content: 'import fake' },
  ])
  assert.equal(graph.edges.length, 0)
})
