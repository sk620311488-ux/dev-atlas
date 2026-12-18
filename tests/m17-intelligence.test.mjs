import test from 'node:test'
import assert from 'node:assert/strict'
import { parseGitHubRepositoryUrl } from '../src/lib/githubRepository.mjs'
import { parseExternalDependencies } from '../src/lib/externalDependencies.mjs'
import { buildHierarchicalGraph } from '../src/lib/hierarchicalGraph.mjs'

test('parses GitHub repository and branch URLs safely', () => {
  assert.deepEqual(parseGitHubRepositoryUrl('https://github.com/acme/demo'), { owner: 'acme', repository: 'demo', fullName: 'acme/demo', branch: '' })
  assert.equal(parseGitHubRepositoryUrl('https://evil.example/acme/demo'), null)
  assert.equal(parseGitHubRepositoryUrl('not a url'), null)
  assert.deepEqual(parseGitHubRepositoryUrl('https://github.com/acme/demo/tree/feature/a'), { owner: 'acme', repository: 'demo', fullName: 'acme/demo', branch: 'feature/a' })
})

test('extracts Dart and Python declared dependencies from manifests', () => {
  const result = parseExternalDependencies([
    { name: 'pubspec.yaml', path: 'pubspec.yaml', content: 'dependencies:\n  flutter:\n    sdk: flutter\n  supabase_flutter: ^2.0.0\ndev_dependencies:\n  flutter_test:\n    sdk: flutter' },
    { name: 'requirements.txt', path: 'requirements.txt', content: 'requests>=2.31\n# ignored\nfastapi==0.1.0' },
    { name: 'pyproject.toml', path: 'pyproject.toml', content: '[project]\ndependencies = ["httpx>=0.1"]' },
  ])
  assert.ok(result.dependencies.some((item) => item.name === 'supabase_flutter' && item.ecosystem === 'dart'))
  assert.ok(result.dependencies.some((item) => item.name === 'requests' && item.version === '>=2.31'))
  assert.ok(result.dependencies.some((item) => item.name === 'httpx' && item.ecosystem === 'python'))
})

test('builds module-level links and preserves same-module file dependencies for drill-down', () => {
  const files = [
    { path: 'lib/screens/home.dart', name: 'home.dart', kind: 'source' },
    { path: 'lib/screens/login.dart', name: 'login.dart', kind: 'source' },
    { path: 'lib/services/auth.dart', name: 'auth.dart', kind: 'source' },
  ]
  const graph = buildHierarchicalGraph(files, [
    { from: 'lib/screens/home.dart', to: 'lib/screens/login.dart', line: 1 },
    { from: 'lib/screens/home.dart', to: 'lib/services/auth.dart', line: 2 },
  ])
  assert.equal(graph.modules.length, 2)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].from, 'lib/screens')
  assert.equal(graph.edges[0].to, 'lib/services')
  assert.equal(graph.modules.find((item) => item.id === 'lib/screens').files.length, 2)
})
