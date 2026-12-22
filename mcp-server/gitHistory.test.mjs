import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm,readFile,readdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import os from 'node:os'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {captureGitHistory,parseChangedPaths} from './gitHistory.mjs'
import {saveGitHistory,loadGitHistory,purgeGitHistory} from './gitHistoryStore.mjs'
import {createGitHistoryQueries} from './gitHistoryQuery.mjs'
import {parseGitHistorySnapshot,compareObservedRefs,HISTORY_LIMITS} from '../src/lib/intelligence/gitHistoryContract.mjs'

const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',stdio:'pipe'}).trim()
async function fixture(fn){
 const tmp=await mkdtemp(path.join(os.tmpdir(),'devatlas-m28-'))
 const repo=path.join(tmp,'repo'),store=path.join(tmp,'store')
 try{
  await mkdir(repo);await mkdir(store);git(repo,'init','-b','main');git(repo,'config','user.name','Fixture');git(repo,'config','user.email','fixture@example.com')
  await fn(repo,store,tmp)
 }finally{await rm(tmp,{recursive:true,force:true})}
}
async function commitFile(repo,file,content,subject){
 await writeFile(path.join(repo,file),content);git(repo,'add','--',file);git(repo,'commit','-m',subject);return git(repo,'rev-parse','HEAD')
}
test('history requires explicit opt-in and refuses repository-local storage',()=>fixture(async(repo,store)=>{
 await assert.rejects(captureGitHistory(repo),/explicitly enabled/)
 await assert.rejects(saveGitHistory(repo,store,{explicitConsent:'yes'}),/consent/)
 await assert.rejects(saveGitHistory(repo,repo,{explicitConsent:true}),/outside/)
 assert.deepEqual(await readdir(store),[])
}))
test('captures root, rename, deletion, binary status and excludes likely secret paths without storing content',()=>fixture(async(repo)=>{
 const root=await commitFile(repo,'one.js','SOURCE_BODY_ABC','initial')
 git(repo,'mv','one.js','renamed.js');git(repo,'commit','-m','rename')
 const renameId=git(repo,'rev-parse','HEAD')
 await commitFile(repo,'binary.dat',Buffer.from([0,1,2,3]),'binary')
 await commitFile(repo,'.env','PASSWORD=DO_NOT_RECORD','password=do-not-retain')
 git(repo,'rm','renamed.js');git(repo,'commit','-m','delete')
 const before=git(repo,'rev-parse','HEAD'),status=git(repo,'status','--porcelain')
 const result=await captureGitHistory(repo,{explicitConsent:true})
 assert.equal(result.commits.length,5)
 assert.deepEqual(result.commits.find(c=>c.id===root).changes,[{status:'A',path:'one.js'}])
 assert.deepEqual(result.commits.find(c=>c.id===renameId).changes,[{status:'R',path:'renamed.js',previousPath:'one.js',similarity:100}])
 assert.equal(result.commits[0].changes[0].status,'D')
 assert.ok(result.commits.some(c=>c.changes.some(f=>f.path==='binary.dat')))
 assert.ok(result.commits.some(c=>c.changesIncomplete))
 assert.doesNotMatch(JSON.stringify(result),/SOURCE_BODY_ABC|DO_NOT_RECORD|do-not-retain|fixture@example\.com|\.env/)
 assert.equal(git(repo,'rev-parse','HEAD'),before);assert.equal(git(repo,'status','--porcelain'),status)
}))
test('first-parent merge metadata and detached HEAD are accurate',()=>fixture(async(repo)=>{
 await commitFile(repo,'base.js','base','base')
 git(repo,'checkout','-b','feature');await commitFile(repo,'feature.js','feature','feature')
 git(repo,'checkout','main');await commitFile(repo,'main.js','main','main')
 git(repo,'merge','--no-ff','feature','-m','merge');const merge=git(repo,'rev-parse','HEAD')
 git(repo,'checkout','--detach',merge)
 const history=await captureGitHistory(repo,{explicitConsent:true})
 assert.equal(history.observations[0].branch,null)
 assert.equal(history.observations[0].head,merge)
 assert.equal(history.commits[0].parents.length,2)
 assert.deepEqual(history.commits[0].changes,[{status:'A',path:'feature.js'}])
}))
test('shallow boundary does not invent a root change list',()=>fixture(async(repo,store,tmp)=>{
 await commitFile(repo,'one.js','1','one')
 await commitFile(repo,'two.js','2','two')
 const shallow=path.join(tmp,'shallow')
 execFileSync('git',['clone','--quiet','--depth=1',pathToFileURL(repo).href,shallow],{stdio:'pipe'})
 const history=await captureGitHistory(shallow,{explicitConsent:true})
 assert.equal(history.observations[0].shallow,true)
 assert.equal(history.commits.length,1)
 assert.equal(history.commits[0].changesIncomplete,true)
 assert.deepEqual(history.commits[0].changes,[])
}))
test('retains prior observations after amend and branch deletion, and purges only its own file',()=>fixture(async(repo,store)=>{
 const old=await commitFile(repo,'one.js','1','one');git(repo,'branch','temporary')
 const a=await saveGitHistory(repo,store,{explicitConsent:true})
 git(repo,'commit','--amend','-m','amended');git(repo,'branch','-D','temporary')
 const updated=git(repo,'rev-parse','HEAD')
 const b=await saveGitHistory(repo,store,{explicitConsent:true})
 assert.equal(a.file,b.file)
 assert.ok(b.snapshot.commits.some(c=>c.id===old))
 assert.ok(b.snapshot.commits.some(c=>c.id===updated))
 assert.equal(b.snapshot.observations.length,2)
 const differences=compareObservedRefs(...b.snapshot.observations)
 assert.ok(differences.some(d=>d.name==='refs/heads/main'&&d.kind==='moved'))
 assert.ok(differences.some(d=>d.name==='refs/heads/temporary'&&d.kind==='disappeared'))
 assert.deepEqual(await loadGitHistory(repo,store,{explicitConsent:true}),b.snapshot)
 assert.equal(await purgeGitHistory(repo,store,{explicitConsent:true}),true)
 assert.equal(await loadGitHistory(repo,store,{explicitConsent:true}),null)
 assert.deepEqual(await readdir(store),[])
}))
test('empty checkout, bounded results, invalid input and separate repositories',()=>fixture(async(repo,store,tmp)=>{
 const empty=await captureGitHistory(repo,{explicitConsent:true})
 assert.equal(empty.commits.length,0)
 assert.equal(empty.observations[0].head,null)
 await commitFile(repo,'a.js','1','a');await commitFile(repo,'a.js','2','b')
 const result=await saveGitHistory(repo,store,{explicitConsent:true,limit:1})
 assert.equal(result.snapshot.commits.length,1)
 assert.equal(result.snapshot.observations[0].captureTruncated,true)
 const other=path.join(tmp,'other');await mkdir(other);git(other,'init','-b','main')
 assert.equal(await loadGitHistory(other,store,{explicitConsent:true}),null)
 assert.throws(()=>parseGitHistorySnapshot('x'.repeat(HISTORY_LIMITS.bytes+1)),/limit/)
 assert.throws(()=>parseGitHistorySnapshot('{"kind":"local-git-history"}'),/Invalid/)
 assert.equal(parseGitHistorySnapshot(await readFile(result.file,'utf8')).repository.id,result.snapshot.repository.id)
 const malformed={...result.snapshot,commits:[{...result.snapshot.commits[0],changes:[{status:'A',path:'../unsafe'}]}]}
 assert.throws(()=>parseGitHistorySnapshot(JSON.stringify(malformed)),/Invalid/)
 const capped=parseChangedPaths(Array.from({length:501},(_,n)=>'A\0file'+n+'.js\0').join(''))
 assert.equal(capped.changes.length,500);assert.equal(capped.changesIncomplete,true)
}))
test('MCP reads only configured repository with opt-in and connects paths to current architecture',()=>fixture(async(repo)=>{
 const id=await commitFile(repo,'app.js','app.get("/x", handler)','initial')
 const service={getFullStackArchitecture:()=>({nodes:[{id:'route:x',evidence:{path:'app.js'}},{id:'other',evidence:{path:'unrelated.js'}}],summary:{truncated:false},resultTruncated:false})}
 const disabled=createGitHistoryQueries({repositoryPath:repo,service})
 await assert.rejects(disabled.timeline(),/opt-in/)
 const enabled=createGitHistoryQueries({repositoryPath:repo,service,enabled:true})
 assert.throws(()=>enabled.context({commitId:id}),/first/)
 const timeline=await enabled.timeline()
 assert.equal(timeline.commits[0].id,id)
 assert.deepEqual(enabled.context({commitId:id}).architectureNodes.map(n=>n.id),['route:x'])
 assert.throws(()=>enabled.context({commitId:'0'.repeat(40)}),/not in/)
}))

test('retention expires old observations and unreachable commits; a held lock prevents capture',()=>fixture(async(repo,store)=>{
 const previous=await commitFile(repo,'a.js','1','old')
 const saved=await saveGitHistory(repo,store,{explicitConsent:true})
 const expired='2000-01-01T00:00:00.000Z'
 const old={...saved.snapshot,commits:saved.snapshot.commits.map(c=>({...c,lastObservedAt:expired})),observations:saved.snapshot.observations.map(o=>({...o,observedAt:expired}))}
 await writeFile(saved.file,JSON.stringify(old))
 git(repo,'commit','--amend','-m','new')
 await writeFile(saved.file+'.lock','held')
 await assert.rejects(saveGitHistory(repo,store,{explicitConsent:true}),/locked/)
 await rm(saved.file+'.lock')
 const recent=await saveGitHistory(repo,store,{explicitConsent:true,retentionDays:1})
 assert.equal(recent.snapshot.observations.length,1)
 assert.ok(!recent.snapshot.commits.some(c=>c.id===previous))
}))
test('CLI capture/export/purge work against explicit store and refuse missing consent',()=>fixture(async(repo,store)=>{
 await commitFile(repo,'a.js','body','old')
 const cli=new URL('./git-history-cli.mjs',import.meta.url)
 const args=[fileURLToPath(cli)]
 const node=(...extra)=>execFileSync(process.execPath,[...args,...extra],{stdio:'pipe',encoding:'utf8'})
 assert.throws(()=>node('capture',repo,store))
 assert.deepEqual(await readdir(store),[])
 const captured=JSON.parse(node('capture',repo,store,'--consent','--limit=1'))
 assert.equal(captured.commits,1)
 assert.equal(JSON.parse(node('export',repo,store,'--consent')).commits.length,1)
 assert.match(node('purge',repo,store,'--consent'),/removed/)
 assert.deepEqual(await readdir(store),[])
}))

test('retained timeline preserves HEAD-first Git ordering when commit timestamps tie',()=>fixture(async(repo,store)=>{
 const date='2025-01-01T00:00:00Z'
 const env={...process.env,GIT_AUTHOR_DATE:date,GIT_COMMITTER_DATE:date}
 const timedGit=(...args)=>execFileSync('git',['-C',repo,...args],{env,stdio:'pipe'})
 await writeFile(path.join(repo,'a.js'),'1');timedGit('add','.');timedGit('commit','-m','initial')
 const initial=git(repo,'rev-parse','HEAD')
 await saveGitHistory(repo,store,{explicitConsent:true})
 await writeFile(path.join(repo,'a.js'),'2');timedGit('add','.');timedGit('commit','-m','latest')
 const head=git(repo,'rev-parse','HEAD')
 const history=await saveGitHistory(repo,store,{explicitConsent:true})
 assert.deepEqual(history.snapshot.commits.map(c=>c.id),[head,initial])
}))

test('machine-readable log ignores log.showSignature even for a signed commit object',()=>fixture(async(repo)=>{
 await commitFile(repo,'a.js','1','initial')
 const raw=git(repo,'cat-file','commit','HEAD')
 const [header,...message]=raw.split('\n\n')
 const signed=header+'\ngpgsig -----BEGIN PGP SIGNATURE-----\n fake-fixture-signature\n -----END PGP SIGNATURE-----\n\n'+message.join('\n\n')+'\n'
 const id=execFileSync('git',['-C',repo,'hash-object','-w','-t','commit','--stdin'],{input:signed,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim()
 git(repo,'update-ref','refs/heads/main',id);git(repo,'config','log.showSignature','true')
 const history=await captureGitHistory(repo,{explicitConsent:true})
 assert.equal(history.commits[0].id,id)
 assert.equal(history.commits[0].subject,'initial')
}))
test('live MCP timeline exposes capture truncation when older commits are outside the requested limit',()=>fixture(async(repo)=>{
 await commitFile(repo,'a.js','1','initial');await commitFile(repo,'a.js','2','second')
 const query=createGitHistoryQueries({repositoryPath:repo,service:{},enabled:true})
 const result=await query.timeline({limit:1})
 assert.equal(result.commits.length,1)
 assert.equal(result.latestObservation.captureTruncated,true)
 assert.equal(result.resultTruncated,true)
}))
