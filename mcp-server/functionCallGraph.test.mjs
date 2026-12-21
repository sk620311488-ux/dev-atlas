import test from 'node:test'
import assert from 'node:assert/strict'
import { buildFunctionCallGraph, analyzeFunctionImpact } from './functionCallGraph.mjs'

test('builds function-level calls and traces direct/transitive impact', () => {
  const sourceFiles = [{
    path: 'src/app.py',
    language: 'python',
    content: 'def alpha():\n    beta()\n\ndef beta():\n    gamma()\n\ndef gamma():\n    return 1\n',
  }]
  const symbols = [
    { id: 'src/app.py:1:function:alpha', name: 'alpha', kind: 'function', language: 'python', path: 'src/app.py', line: 1, signature: 'def alpha():' },
    { id: 'src/app.py:4:function:beta', name: 'beta', kind: 'function', language: 'python', path: 'src/app.py', line: 4, signature: 'def beta():' },
    { id: 'src/app.py:7:function:gamma', name: 'gamma', kind: 'function', language: 'python', path: 'src/app.py', line: 7, signature: 'def gamma():' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.equal(graph.edges.length, 2)
  assert.ok(graph.edges.some((edge) => edge.from === symbols[0].id && edge.to === symbols[1].id))
  const impact = analyzeFunctionImpact(graph, symbols[2].id)
  assert.equal(impact.directCallers.length, 1)
  assert.equal(impact.directCallers[0].name, 'beta')
  assert.equal(impact.transitiveCallers[0].name, 'alpha')
})

test('keeps ambiguous same-name calls out of verified call edges', () => {
  const sourceFiles = [
    { path: 'a.py', language: 'python', content: 'def run():\n    shared()\n' },
    { path: 'b.py', language: 'python', content: 'def shared():\n    pass\n' },
    { path: 'c.py', language: 'python', content: 'def shared():\n    pass\n' },
  ]
  const symbols = [
    { id: 'a.py:1:function:run', name: 'run', kind: 'function', language: 'python', path: 'a.py', line: 1, signature: 'def run():' },
    { id: 'b.py:1:function:shared', name: 'shared', kind: 'function', language: 'python', path: 'b.py', line: 1, signature: 'def shared():' },
    { id: 'c.py:1:function:shared', name: 'shared', kind: 'function', language: 'python', path: 'c.py', line: 1, signature: 'def shared():' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.equal(graph.edges.length, 0)
  assert.ok(graph.unresolved.some((item) => item.name === 'shared' && item.reason === 'ambiguous-symbol-name'))
})


test('records member-call candidates once with absolute source-line evidence', () => {
  const sourceFiles = [
    { path: 'src/app.ts', language: 'typescript', content: 'export function start() {\n  client.run()\n}\n' },
    { path: 'src/client.ts', language: 'typescript', content: 'export function run() {}\n' },
  ]
  const symbols = [
    { id: 'src/app.ts:1:function:start', name: 'start', kind: 'function', language: 'typescript', path: 'src/app.ts', line: 1, signature: 'function start()' },
    { id: 'src/client.ts:1:function:run', name: 'run', kind: 'function', language: 'typescript', path: 'src/client.ts', line: 1, signature: 'function run()' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].relation, 'method-call-candidate')
  assert.equal(graph.edges[0].status, 'unique-name-candidate')
  assert.deepEqual(graph.edges[0].evidence, { path: 'src/app.ts', line: 2, expression: 'run' })
})


test('reports calls without an indexed target as unresolved', () => {
  const sourceFiles = [{ path: 'app.py', language: 'python', content: 'def run():\n    fetch_data()\n' }]
  const symbols = [
    { id: 'app.py:1:function:run', name: 'run', kind: 'function', language: 'python', path: 'app.py', line: 1, signature: 'def run():' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.ok(graph.unresolved.some((item) => item.name === 'fetch_data' && item.reason === 'no-indexed-target'))
})


test('does not report method declarations as unresolved calls', () => {
  const sourceFiles = [{
    path: 'src/Service.java',
    language: 'java',
    content: 'class Service {\n  void start() { helper(); }\n  void helper() {}\n}\n',
  }]
  const symbols = [
    { id: 'src/Service.java:2:method:start', name: 'start', kind: 'method', language: 'java', path: 'src/Service.java', line: 2, signature: 'void start()' },
    { id: 'src/Service.java:3:method:helper', name: 'helper', kind: 'method', language: 'java', path: 'src/Service.java', line: 3, signature: 'void helper()' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.equal(graph.edges.length, 1)
  assert.equal(graph.edges[0].from, symbols[0].id)
  assert.equal(graph.edges[0].to, symbols[1].id)
  assert.equal(graph.unresolved.length, 0)
})


test('does not attribute a later function body to an expression-bodied arrow function', () => {
  const sourceFiles = [{
    path: 'src/app.js',
    language: 'javascript',
    content: 'const handler = () => fetchData();\\nfunction later() {\\n  hiddenCall();\\n}\\n',
  }]
  const symbols = [
    { id: 'src/app.js:1:function:handler', name: 'handler', kind: 'function', language: 'javascript', path: 'src/app.js', line: 1, signature: 'const handler = () => fetchData()' },
    { id: 'src/app.js:2:function:later', name: 'later', kind: 'function', language: 'javascript', path: 'src/app.js', line: 2, signature: 'function later()' },
  ]
  const graph = buildFunctionCallGraph(sourceFiles, symbols)
  assert.ok(graph.unresolved.some(item => item.from === symbols[0].id && item.name === 'fetchData'))
  assert.ok(graph.unresolved.some(item => item.from === symbols[1].id && item.name === 'hiddenCall'))
  assert.ok(!graph.unresolved.some(item => item.from === symbols[0].id && item.name === 'hiddenCall'))
})
