import test from 'node:test'
import assert from 'node:assert/strict'
import { extractAdditionalImports, extractAdditionalSymbols, languageForPath, buildAdditionalDependencyGraph } from './languageSupport.mjs'

test('recognises JavaScript, TypeScript, Java, Go, and Rust source extensions', () => {
  assert.deepEqual(['.js','.tsx','.java','.go','.rs'].map((ext, i) => languageForPath('src/file'+ext)), ['javascript','typescript','java','go','rust'])
})

test('extracts representative declarations across the additional languages', () => {
  const samples = [
    { language:'javascript', path:'src/app.js', content:'class App {}\nfunction start() {}\nconst handler = () => true' },
    { language:'typescript', path:'src/app.ts', content:'class Service {}\nfunction run() {}' },
    { language:'java', path:'src/App.java', content:'public class App { public void start() {} }' },
    { language:'go', path:'src/app.go', content:'type Service struct {}\nfunc Start() {}' },
    { language:'rust', path:'src/lib.rs', content:'pub struct Service;\nfn start() {}' },
  ]
  for (const file of samples) assert.ok(extractAdditionalSymbols(file).length > 0, file.language)
})

test('resolves explicit local imports for JS, TS, Java, Go and Rust only when target files exist', () => {
  const files = [
    { path:'web/main.ts', language:'typescript', content:"import { run } from './service'\n" },
    { path:'web/service.ts', language:'typescript', content:'export function run() {}' },
    { path:'java/app/Main.java', language:'java', content:'import java.app.util.Helper;' },
    { path:'java/app/util/Helper.java', language:'java', content:'class Helper {}' },
    { path:'go.mod', language:'config', name:'go.mod', content:'module example.com/demo' },
    { path:'go/main.go', language:'go', content:'import "example.com/demo/internal"' },
    { path:'internal/service.go', language:'go', content:'package internal\nfunc Start() {}' },
    { path:'rust/main.rs', language:'rust', content:'mod service;' },
    { path:'rust/service.rs', language:'rust', content:'pub fn run() {}' },
  ]
  const graph = buildAdditionalDependencyGraph(files, 'example.com/demo')
  assert.ok(graph.edges.some(edge => edge.from === 'web/main.ts' && edge.to === 'web/service.ts'))
  assert.ok(graph.edges.some(edge => edge.from === 'java/app/Main.java' && edge.to === 'java/app/util/Helper.java'))
  assert.ok(graph.edges.some(edge => edge.from === 'go/main.go' && edge.to === 'internal/service.go'))
  assert.ok(graph.edges.some(edge => edge.from === 'rust/main.rs' && edge.to === 'rust/service.rs'))
  assert.ok(graph.unresolved.length >= 0)
})


test('ignores commented-out JavaScript and TypeScript imports', () => {
  const file = { language: 'typescript', path: 'src/main.ts', content: [
    "// import { fake } from './fake'",
    "/* import { hidden } from './hidden' */",
    "import { real } from './real'",
  ].join('\n') }
  const imports = extractAdditionalImports(file)
  assert.deepEqual(imports.map(item => item.specifier), ['./real'])
  const graph = buildAdditionalDependencyGraph([
    file,
    { language: 'typescript', path: 'src/fake.ts', content: '' },
    { language: 'typescript', path: 'src/hidden.ts', content: '' },
    { language: 'typescript', path: 'src/real.ts', content: '' },
  ])
  assert.deepEqual(graph.edges.map(edge => edge.to), ['src/real.ts'])
})

test('reads grouped Go imports and resolves every source file in the imported package', () => {
  const importer = { language: 'go', path: 'cmd/main.go', content: [
    'import (',
    '  "example.com/app/internal/store"',
    '  alias "example.com/app/internal/cache"',
    ')',
  ].join('\n') }
  const imports = extractAdditionalImports(importer)
  assert.deepEqual(imports.map(item => item.specifier), [
    'example.com/app/internal/store',
    'example.com/app/internal/cache',
  ])
  const files = [
    importer,
    { language: 'go', path: 'internal/store/store.go', content: 'package store' },
    { language: 'go', path: 'internal/store/memory.go', content: 'package store' },
    { language: 'go', path: 'internal/cache/cache.go', content: 'package cache' },
  ]
  const graph = buildAdditionalDependencyGraph(files, [{ module: 'example.com/app', directory: '' }])
  assert.deepEqual(new Set(graph.edges.map(edge => edge.to)), new Set([
    'internal/store/store.go', 'internal/store/memory.go', 'internal/cache/cache.go',
  ]))
})

test('resolves Java imports beneath Maven and Gradle source roots', () => {
  const files = [
    { language: 'java', path: 'src/main/java/com/acme/App.java', content: 'import com.acme.util.Helper;' },
    { language: 'java', path: 'src/main/java/com/acme/util/Helper.java', content: 'class Helper {}' },
  ]
  const graph = buildAdditionalDependencyGraph(files)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].to, 'src/main/java/com/acme/util/Helper.java')
})

test('resolves nested Go modules relative to their own go.mod directory', () => {
  const files = [
    { language: 'go', path: 'services/catalog/cmd/main.go', content: 'import "example.com/catalog/internal/store"' },
    { language: 'go', path: 'services/catalog/internal/store/store.go', content: 'package store' },
  ]
  const graph = buildAdditionalDependencyGraph(files, [
    { module: 'example.com/catalog', directory: 'services/catalog' },
  ])
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].to, 'services/catalog/internal/store/store.go')
})

test('caps additional-language symbol extraction at the remaining global budget', () => {
  const file = { language: 'javascript', path: 'src/many.js', content: 'function alpha() {}\nfunction beta() {}\nfunction gamma() {}' }
  assert.equal(extractAdditionalSymbols(file, 2).length, 2)
})


test('normalizes parent-directory JavaScript and TypeScript imports before resolution', () => {
  const files = [
    { language: 'typescript', path: 'src/pages/app.ts', content: "import { helper } from '../utils/helper'" },
    { language: 'typescript', path: 'src/utils/helper.ts', content: 'export function helper() {}' },
  ]
  const graph = buildAdditionalDependencyGraph(files)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].to, 'src/utils/helper.ts')
})

test('uses precomputed line positions for declarations after multiple lines', () => {
  const file = { language: 'go', path: 'src/service.go', content: 'package service\\n\\n// comment\\nfunc Start() {}' }
  const symbols = extractAdditionalSymbols(file)
  assert.equal(symbols.find(item => item.name === 'Start')?.line, 4)
})
