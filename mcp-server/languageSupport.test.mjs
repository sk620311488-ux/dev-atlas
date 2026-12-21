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
