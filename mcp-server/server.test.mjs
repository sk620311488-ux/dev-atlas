import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('starts the local MCP stdio server against an explicitly selected repository', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-mcp-server-'))
  const serverPath = fileURLToPath(new URL('./server.mjs', import.meta.url))
  let child
  try {
    await writeFile(path.join(root, 'main.py'), 'def main():\\n    return True\\n')
    child = spawn(process.execPath, [serverPath, root], { stdio: ['pipe', 'pipe', 'pipe'] })
    let stderr = ''
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('MCP server did not report stdio readiness within 10 seconds.')), 10000)
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString()
        if (stderr.includes('DevAtlas MCP server connected over stdio.')) {
          clearTimeout(timeout)
          resolve()
        }
      })
      child.once('error', (error) => { clearTimeout(timeout); reject(error) })
      child.once('exit', (code) => {
        if (!stderr.includes('DevAtlas MCP server connected over stdio.')) {
          clearTimeout(timeout)
          reject(new Error('MCP server exited before becoming ready (code ' + code + '): ' + stderr))
        }
      })
    })
    assert.match(stderr, /DevAtlas MCP server connected over stdio\./)
  } finally {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM')
      await Promise.race([once(child, 'exit'), new Promise(resolve => setTimeout(resolve, 3000))])
    }
    await rm(root, { recursive: true, force: true })
  }
})
