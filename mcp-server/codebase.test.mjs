import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCodebaseService } from './codebase.mjs'

test('indexes local source files and exposes verified dependencies, symbols, modules, and impact', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-mcp-'))
  try {
    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'src', 'service.py'), 'class AuthService:\n    def login(self):\n        return True\n')
    await writeFile(path.join(root, 'src', 'app.py'), 'from src.service import AuthService\n')
    const service = await createCodebaseService(root)
    const summary = await service.refresh()
    assert.equal(summary.counts.files, 2)
    assert.equal(summary.counts.verifiedDependencies, 1)
    assert.ok(summary.counts.symbols >= 2)
    const deps = service.getDependencies('src/app.py')
    assert.equal(deps.outgoing.length, 1)
    const impact = service.analyzeImpact('src/service.py')
    assert.deepEqual(impact.direct.map((item) => item.path), ['src/app.py'])
    const search = service.searchCode('AuthService')
    assert.ok(search.symbols.some((item) => item.name === 'AuthService'))
    assert.ok(service.listModules().modules.length > 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects paths outside the indexed repository', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-mcp-'))
  try {
    await writeFile(path.join(root, 'main.py'), 'def hello():\n    return 1\n')
    const service = await createCodebaseService(root)
    await service.refresh()
    assert.throws(() => service.getDependencies('../secret.py'), /not part of the indexed repository/)
    await assert.rejects(() => service.getFile('../secret.py'), /not found/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('indexes additional language modules and raises source capacity', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-multi-'))
  try {
    await mkdir(path.join(root, 'web'), { recursive: true })
    await mkdir(path.join(root, 'java', 'demo'), { recursive: true })
    await mkdir(path.join(root, 'internal'), { recursive: true })
    await mkdir(path.join(root, 'go'), { recursive: true })
    await mkdir(path.join(root, 'rust'), { recursive: true })
    await writeFile(path.join(root, 'package.json'), '{"name":"fixture"}')
    await writeFile(path.join(root, 'go.mod'), 'module example.com/demo')
    await writeFile(path.join(root, 'web', 'main.ts'), "import { run } from './service'\n")
    await writeFile(path.join(root, 'web', 'service.ts'), 'export function run() {}\n')
    await writeFile(path.join(root, 'java', 'demo', 'Main.java'), 'package demo;\\nimport demo.Helper;\\nclass Main {}')
    await writeFile(path.join(root, 'java', 'demo', 'Helper.java'), 'package demo; class Helper {}')
    await writeFile(path.join(root, 'go', 'main.go'), 'import "example.com/demo/internal"')
    await writeFile(path.join(root, 'internal', 'service.go'), 'package internal\nfunc Start() {}')
    await writeFile(path.join(root, 'rust', 'main.rs'), 'mod service;')
    await writeFile(path.join(root, 'rust', 'service.rs'), 'pub fn run() {}')
    const service = await createCodebaseService(root)
    const summary = await service.refresh()
    assert.equal(summary.counts.files, 10)
    assert.ok(summary.counts.symbols >= 4)
    assert.ok(summary.counts.verifiedDependencies >= 3)
    assert.equal(service.getDependencies('web/main.ts').outgoing.length, 1)
    assert.equal(service.getDependencies('rust/main.rs').outgoing.length, 1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})


test('returns cross-file function relationships in a scoped detailed graph', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-function-'))
  try {
    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'src', 'app.py'), 'def start():\n    helper()\n')
    await writeFile(path.join(root, 'src', 'service.py'), 'def helper():\n    return True\n')
    const service = await createCodebaseService(root)
    const summary = await service.refresh()
    assert.equal(summary.counts.functionCallRelationships, 1)
    const graph = service.getFunctionCallGraph({ filePath: 'src/app.py', limit: 1 })
    assert.equal(graph.edges.length, 1)
    assert.deepEqual(new Set(graph.nodes.map((node) => node.path)), new Set(['src/app.py', 'src/service.py']))
    const target = graph.nodes.find((node) => node.name === 'helper')
    const impact = service.getFunctionImpact(target.id)
    assert.equal(impact.directCallers.length, 1)
    assert.equal(impact.directCallers[0].name, 'start')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})


test('indexes nested Go modules and all files in imported packages', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-go-nested-'))
  try {
    await mkdir(path.join(root, 'services', 'catalog', 'cmd'), { recursive: true })
    await mkdir(path.join(root, 'services', 'catalog', 'internal', 'store'), { recursive: true })
    await writeFile(path.join(root, 'services', 'catalog', 'go.mod'), 'module example.com/catalog')
    await writeFile(path.join(root, 'services', 'catalog', 'cmd', 'main.go'), 'package main\nimport "example.com/catalog/internal/store"')
    await writeFile(path.join(root, 'services', 'catalog', 'internal', 'store', 'store.go'), 'package store\nfunc Open() {}')
    await writeFile(path.join(root, 'services', 'catalog', 'internal', 'store', 'memory.go'), 'package store\nfunc Memory() {}')
    const service = await createCodebaseService(root)
    const summary = await service.refresh()
    assert.equal(summary.counts.verifiedDependencies, 2)
    const deps = service.getDependencies('services/catalog/cmd/main.go')
    assert.deepEqual(new Set(deps.outgoing.map(edge => edge.to)), new Set([
      'services/catalog/internal/store/store.go',
      'services/catalog/internal/store/memory.go',
    ]))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})


test('full-stack MCP analysis reads the local snapshot, SQL files, and bounds results',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-full-stack-'))
  try {
    await writeFile(path.join(root,'client.js'),"fetch('/api/users')")
    await writeFile(path.join(root,'server.js'),"app.get('/api/users', handle); function handle(){ return db.from('users') }")
    await writeFile(path.join(root,'schema.sql'),'CREATE TABLE users(id integer);')
    const service=await createCodebaseService(root)
    await service.refresh()
    const graph=service.getFullStackArchitecture()
    assert.equal(graph.summary.routes,1)
    assert.equal(graph.summary.databaseObjects,1)
    assert.deepEqual(graph.edges.map(edge=>edge.type).sort(),['client-requests-route','references-data','route-handles'])
    const bounded=service.getFullStackArchitecture({limit:1})
    assert.equal(bounded.nodes.length,1)
    assert.equal(bounded.edges.length,0)
    assert.equal(bounded.resultTruncated,true)
    await writeFile(path.join(root,'client.js'),"fetch('/missing')")
    assert.equal(service.getFullStackArchitecture().edges.length,3)
    await service.refresh()
    assert.equal(service.getFullStackArchitecture().edges.length,2)
  } finally {await rm(root,{recursive:true,force:true})}
})
