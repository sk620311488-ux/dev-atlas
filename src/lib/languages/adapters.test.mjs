import test from 'node:test'
import assert from 'node:assert/strict'
import { languageForPath, extractAdditionalSymbols, buildAdditionalDependencyGraph } from './adapters.mjs'

test('shared language registry recognises all seven source languages', () => {
  const cases = {
    'main.dart': 'dart', 'main.py': 'python', 'app.js': 'javascript',
    'app.tsx': 'typescript', 'Main.java': 'java', 'main.go': 'go', 'lib.rs': 'rust',
  }
  for (const [path, language] of Object.entries(cases)) assert.equal(languageForPath(path), language)
  assert.equal(languageForPath('README.md'), null)
})

test('extracts declarations for JavaScript, TypeScript, Java, Go, and Rust', () => {
  const samples = [
    { path: 'app.js', language: 'javascript', content: 'export function boot() {}\\nconst load = () => true' },
    { path: 'app.ts', language: 'typescript', content: 'export class Atlas {}\\nexport const start = () => true' },
    { path: 'Main.java', language: 'java', content: 'public class Main {\\n public void run() {}\\n}' },
    { path: 'main.go', language: 'go', content: 'type Service struct {}\\nfunc Start() {}' },
    { path: 'lib.rs', language: 'rust', content: 'pub struct Atlas;\\npub fn start() {}' },
  ]
  for (const file of samples) assert.ok(extractAdditionalSymbols(file).length > 0, file.language)
})

test('builds evidence-backed JavaScript and TypeScript relative dependency edges', () => {
  const files = [
    { path: 'src/main.ts', language: 'typescript', content: "import { boot } from './boot.js'\\n" },
    { path: 'src/boot.js', language: 'javascript', content: 'export function boot() {}\\n' },
  ]
  const graph = buildAdditionalDependencyGraph(files)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].from, 'src/main.ts')
  assert.equal(graph.edges[0].to, 'src/boot.js')
  assert.equal(graph.edges[0].line, 1)
})
