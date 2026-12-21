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
