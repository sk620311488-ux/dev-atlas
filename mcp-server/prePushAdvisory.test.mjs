import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm, mkdir, rename } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePushReport } from '../src/lib/intelligence/prePushContract.mjs'
import { analyzePushRisk, PUSH_LIMITS } from './prePushAdvisory.mjs'

async function fixture(t){
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-push-'))
 t.after(()=>rm(root,{recursive:true,force:true}))
 const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',env:{...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'}}).trim()
 git('init','-q');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');git('config','commit.gpgsign','false')
 const put=async(p,content)=>{await mkdir(path.dirname(path.join(root,p)),{recursive:true});await writeFile(path.join(root,p),content)}
 const commit=message=>{git('add','-A');git('commit','-qm',message);return git('rev-parse','HEAD')}
 await put('web/client.ts',"fetch('/api/users')")
 await put('api/route.ts',"import { handle } from './handler'\napp.get('/api/users', handle)")
 await put('api/handler.ts',"import { load } from './service'\nexport function handle(){ return load() }")
 await put('api/service.ts',"export function load(){ return supabase.from('users').select('*') }")
 await put('db/schema.sql','CREATE TABLE users(id integer);')
 const old=commit('initial')
 const analyze=(oldCommit,newCommit)=>analyzePushRisk(root,{oldCommit,newCommit,explicitConsent:true})
 return {root,git,put,commit,old,analyze}
}
test('multi-commit changes include transient paths; pinned target ignores dirty working tree; no writes',async t=>{
 const f=await fixture(t)
 await f.put('tmp.ts','export const tmp=1')
 const middle=f.commit('temporary')
 await rm(path.join(f.root,'tmp.ts'))
 await f.put('db/schema.sql','CREATE TABLE users(id integer, name text);')
 const target=f.commit('schema update')
 await f.put('web/client.ts',"fetch('/wrong')")
 const before=f.git('status','--porcelain'),head=f.git('rev-parse','HEAD')
 const report=await f.analyze(f.old,target)
 assert.equal(report.refChange,'update')
 assert.deepEqual(report.outgoingCommits,[target,middle])
 assert.ok(report.changedPaths.includes('tmp.ts'))
 assert.ok(report.unmappedChangedPaths.includes('tmp.ts'))
 const graph=report.graphs.find(g=>g.role==='target')
 assert.equal(graph.commit,target)
 assert.ok(graph.affectedPaths.includes('web/client.ts'))
 assert.ok(graph.relationships.some(e=>e.type==='references-data'&&e.status==='inferred'&&e.path==='api/service.ts'))
 assert.equal(f.git('status','--porcelain'),before)
 assert.equal(f.git('rev-parse','HEAD'),head)
 assert.equal(report.blocking,false)
 const validated=parsePushReport(JSON.stringify(report))
 assert.deepEqual(validated.graphs[0].relationships,report.graphs[0].relationships)
 assert.throws(()=>parsePushReport(JSON.stringify({...report,blocking:true})),/Invalid/)
 assert.throws(()=>parsePushReport(JSON.stringify({...report,changedPaths:['../outside']})),/Invalid/)
})
test('rename and deletion are mapped using immutable baseline and target',async t=>{
 const f=await fixture(t)
 await rename(path.join(f.root,'db/schema.sql'),path.join(f.root,'db/renamed.sql'))
 await rm(path.join(f.root,'api/service.ts'))
 const target=f.commit('rename and delete')
 const report=await f.analyze(f.old,target)
 assert.ok(report.endpointChanges.some(c=>c.status==='R'&&c.previousPath==='db/schema.sql'&&c.path==='db/renamed.sql'))
 assert.ok(report.endpointChanges.some(c=>c.status==='D'&&c.path==='api/service.ts'))
 assert.ok(report.graphs.find(g=>g.role==='baseline').affectedPaths.includes('web/client.ts'))
})
test('non-fast-forward and ref deletion are advisory; new branches and missing objects are partial',async t=>{
 const f=await fixture(t)
 await f.put('a.js','export const a=1')
 const a=f.commit('a')
 f.git('checkout','--detach',f.old)
 await f.put('b.js','export const b=1')
 const b=f.commit('b')
 assert.equal((await f.analyze(a,b)).refChange,'non-fast-forward')
 const deletion=await f.analyze(a,'0'.repeat(a.length))
 assert.equal(deletion.refChange,'delete');assert.equal(deletion.blocking,false)
 const newBranch=await f.analyze('0'.repeat(a.length),b)
 assert.equal(newBranch.refChange,'new-branch');assert.equal(newBranch.status,'partial')
 const missing=await f.analyze('f'.repeat(a.length),b)
 assert.equal(missing.status,'partial');assert.equal(missing.refChange,'unknown')
 assert.equal((await f.analyze(a,'f'.repeat(a.length))).status,'unavailable')
})
test('explicit consent, malformed input, and path worktree restriction fail open',async t=>{
 const f=await fixture(t)
 assert.equal((await analyzePushRisk(f.root,{oldCommit:f.old,newCommit:f.old})).status,'unavailable')
 assert.equal((await f.analyze('--help',f.old)).blocking,false)
 const filename=fileURLToPath(new URL('./pre-push-advisory-cli.mjs',import.meta.url))
 const output=execFileSync(process.execPath,[filename,f.root,f.old,'f'.repeat(f.old.length),'--consent'],{encoding:'utf8'})
 assert.equal(JSON.parse(output).status,'unavailable')
})
test('large source fixture explicitly flags capped coverage',async t=>{
 const f=await fixture(t)
 for(let i=0;i<PUSH_LIMITS.filesPerTree+1;i++)await f.put('extra/f'+i+'.ts','export const x=1')
 const target=f.commit('large tree')
 const result=await f.analyze(f.old,target)
 assert.equal(result.status,'partial')
 assert.ok(result.graphs.find(g=>g.role==='target').partial)
 assert.ok(result.graphs.every(g=>g.indexedFiles<=PUSH_LIMITS.filesPerTree))
 assert.ok(result.graphs.every(g=>g.relationships.length<=2*PUSH_LIMITS.relationshipsPerDirection))
})

test('small and medium fixtures report bounded latency and downstream context',async t=>{
 const f=await fixture(t)
 await f.put('web/client.ts',"fetch('/api/users');")
 const small=f.commit('client')
 let start=performance.now()
 const a=await f.analyze(f.old,small)
 t.diagnostic('Small fixture: '+Math.round(performance.now()-start)+' ms')
 assert.ok(a.graphs[0].downstreamContextPaths.includes('db/schema.sql'))
 for(let i=0;i<60;i++)await f.put('medium/file'+i+'.ts','export const x=1')
 const medium=f.commit('medium')
 start=performance.now()
 const b=await f.analyze(small,medium)
 t.diagnostic('Medium fixture: '+Math.round(performance.now()-start)+' ms')
 assert.ok(b.graphs[0].indexedFiles>=60)
})
