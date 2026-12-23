import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('MCP stdio server initializes and exposes repository and function-graph tools', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'devatlas-mcp-server-'))
  const serverPath = fileURLToPath(new URL('./server.mjs', import.meta.url))
  let child
  try {
    await writeFile(path.join(root, 'main.py'), 'def main():\n    return True\n')
    await writeFile(path.join(root,'client.js'),"fetch('/users')")
    await writeFile(path.join(root,'backend.js'),"app.get('/users', handle); function handle(){return db.from('users')}")
    await writeFile(path.join(root,'schema.sql'),'CREATE TABLE users(id integer);')
    child = spawn(process.execPath, [serverPath, root], { stdio: ['pipe', 'pipe', 'pipe'], env: {...process.env,DEVATLAS_GIT_HISTORY:'0',DEVATLAS_PRE_PUSH_ADVISORY:'0'} })
    let stderr = ''
    let buffer = ''
    const waiters = new Map()
    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString()
      let newline
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue
        let message
        try { message = JSON.parse(line) } catch { continue }
        if (waiters.has(message.id)) {
          const resolve = waiters.get(message.id)
          waiters.delete(message.id)
          resolve(message)
        }
      }
    })
    child.stderr.on('data', (chunk) => { stderr += chunk.toString() })
    const request = (id, method, params = {}) => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        waiters.delete(id)
        reject(new Error('Timed out waiting for MCP response to ' + method + '. stderr: ' + stderr))
      }, 10000)
      waiters.set(id, (message) => { clearTimeout(timeout); resolve(message) })
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    })

    const initialized = await request(1, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'devatlas-smoke-test', version: '1.0.0' },
    })
    assert.equal(initialized.error, undefined)
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')

    const listed = await request(2, 'tools/list')
    const names = listed.result.tools.map((tool) => tool.name)
    assert.equal(names.length,27)
    assert.ok(names.includes('get_repository_summary'))
    assert.ok(names.includes('get_intelligence_capabilities'))
    assert.ok(names.includes('get_full_stack_architecture'))
    assert.ok(names.includes('get_git_change_timeline'))
    assert.ok(names.includes('get_git_commit_context'))
    assert.ok(names.includes('analyze_push_risk'))
    assert.ok(names.includes('list_backend_providers'))
    assert.ok(names.includes('get_function_call_graph'))
    assert.ok(names.includes('analyze_function_impact'))

    const capabilities = await request(3, 'tools/call', { name: 'get_intelligence_capabilities', arguments: {} })
    assert.equal(capabilities.error, undefined)
    assert.match(capabilities.result.content[0].text, /mandatorySignIn/)
    assert.match(capabilities.result.content[0].text, /local-core-repository-analysis|local-repository-analysis/)

    const called = await request(4, 'tools/call', { name: 'get_file', arguments: { file_path: 'main.py' } })
    assert.equal(called.error, undefined)
    assert.match(called.result.content[0].text, /def main/)
    const architecture=await request(5,'tools/call',{name:'get_full_stack_architecture',arguments:{}})
    assert.equal(architecture.error,undefined)
    const graph=JSON.parse(architecture.result.content[0].text)
    assert.equal(graph.summary.routes,1)
    assert.equal(graph.summary.databaseObjects,1)
    assert.ok(graph.edges.some(edge=>edge.type==='client-requests-route'&&edge.status==='inferred'))
    const history=await request(6,'tools/call',{name:'get_git_change_timeline',arguments:{}})
    assert.equal(history.result.isError,true)
    assert.match(history.result.content[0].text,/opt-in/)
    const advisory=await request(7,'tools/call',{name:'analyze_push_risk',arguments:{old_commit:'0'.repeat(40),new_commit:'1'.repeat(40)}})
    const advisoryReport=JSON.parse(advisory.result.content[0].text)
    assert.equal(advisoryReport.status,'unavailable')
    assert.equal(advisoryReport.blocking,false)
    assert.match(advisoryReport.reasons[0],/opt-in/)
    const queries=[
      ['trace_frontend_to_database',{file_path:'client.js'}],
      ['explain_data_flow',{file_path:'client.js'}],
      ['get_api_backend_mapping',{}],
      ['analyze_sql_impact',{table_name:'users'}],
      ['get_edge_function_context',{function_name:'not-found'}],
      ['get_cross_layer_impact',{file_path:'backend.js'}],
    ]
    for(const [i,[name,args]] of queries.entries()){
      assert.ok(names.includes(name))
      const response=await request(10+i,'tools/call',{name,arguments:args})
      assert.equal(response.error,undefined)
      assert.notEqual(response.result.isError,true,response.result.content[0].text)
      const envelope=JSON.parse(response.result.content[0].text)
      assert.equal(envelope.schemaVersion,1)
      if(i===0)assert.equal(envelope.data.paths.length,1)
    }
    for(const [i,[name,args]] of [['get_commit_diff_summary',{commit_id:'1'.repeat(40)}],['compare_architecture_snapshots',{old_commit:'1'.repeat(40),new_commit:'2'.repeat(40)}]].entries()){
      assert.ok(names.includes(name))
      const response=await request(20+i,'tools/call',{name,arguments:args})
      assert.equal(response.result.isError,true)
      assert.match(response.result.content[0].text,/opt-in/)
    }
    assert.match(stderr, /DevAtlas MCP server connected over stdio\./)
  } finally {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM')
      await once(child, 'exit')
    }
    await rm(root, { recursive: true, force: true })
  }
})

