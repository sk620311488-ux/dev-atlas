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


test('strips a shared GitHub repository wrapper before deriving modules', () => {
  const files = [
    { path: 'Sudarshan-mobile-main/lib/features/auth/login.dart', name: 'login.dart', kind: 'source' },
    { path: 'Sudarshan-mobile-main/lib/features/home/home.dart', name: 'home.dart', kind: 'source' },
    { path: 'Sudarshan-mobile-main/lib/core/client.dart', name: 'client.dart', kind: 'source' },
  ]
  const graph = buildHierarchicalGraph(files, [
    { from: files[0].path, to: files[2].path, line: 4 },
    { from: files[1].path, to: files[2].path, line: 8 },
  ])
  assert.equal(graph.modules.length, 2)
  assert.ok(graph.modules.some((item) => item.id === 'lib/features'))
  assert.ok(graph.modules.some((item) => item.id === 'lib/core'))
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].count, 2)
})


test('persists declared external dependency metadata and clears it with repository data', async () => {
  const { saveExternalDependencies, loadExternalDependencies, clearExternalDependencies, EXTERNAL_DEPENDENCIES_KEY } = await import('../src/lib/externalDependencies.mjs')
  let value = null
  const storage = {
    getItem(key) { assert.equal(key, EXTERNAL_DEPENDENCIES_KEY); return value },
    setItem(key, next) { assert.equal(key, EXTERNAL_DEPENDENCIES_KEY); value = next },
    removeItem(key) { assert.equal(key, EXTERNAL_DEPENDENCIES_KEY); value = null },
  }
  const parsed = parseExternalDependencies([{ name: 'requirements.txt', content: 'requests>=2.0' }])
  assert.equal(saveExternalDependencies(parsed.dependencies, storage), true)
  assert.deepEqual(loadExternalDependencies(storage), parsed.dependencies)
  assert.equal(clearExternalDependencies(storage), true)
  assert.deepEqual(loadExternalDependencies(storage), [])
})


test('extracts dependencies from JavaScript, Go, Rust, and Java manifests', () => {
  const result = parseExternalDependencies([
    { name: 'package.json', path: 'package.json', content: '{"dependencies":{"react":"^19.0.0"},"devDependencies":{"vite":"^8.0.0"}}' },
    { name: 'go.mod', path: 'go.mod', content: 'module example.com/app\\n\\nrequire (\\n github.com/stretchr/testify v1.9.0\\n)' },
    { name: 'Cargo.toml', path: 'Cargo.toml', content: '[dependencies]\\nserde = "1.0"\\n' },
    { name: 'pom.xml', path: 'pom.xml', content: '<dependencies><dependency><groupId>org.example</groupId><artifactId>core</artifactId><version>2.0</version></dependency></dependencies>' },
  ])
  assert.ok(result.dependencies.some((item) => item.name === 'react' && item.ecosystem === 'javascript'))
  assert.ok(result.dependencies.some((item) => item.name === 'github.com/stretchr/testify' && item.ecosystem === 'go'))
  assert.ok(result.dependencies.some((item) => item.name === 'serde' && item.ecosystem === 'rust'))
  assert.ok(result.dependencies.some((item) => item.name === 'org.example:core' && item.ecosystem === 'java'))
})
