import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import {getCommitDiffSummary,compareArchitectureSnapshots} from './architectureHistory.mjs'

test('immutable local commit comparison and first-parent/root summary are opt-in and read only',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-diff-'))
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
 try{
  git('init','-q');git('config','user.email','test@example.invalid');git('config','user.name','Test');git('config','commit.gpgsign','false')
  await writeFile(path.join(root,'schema.sql'),'CREATE TABLE users(id integer);')
  await writeFile(path.join(root,'client.js'),"import './server.js'; fetch('/users');")
  await writeFile(path.join(root,'server.js'),"app.get('/users', handle); function handle(){return db.from('users')}")
  git('add','.');git('commit','-qm','first');const oldCommit=git('rev-parse','HEAD')
  const first=await getCommitDiffSummary(root,{commitId:oldCommit,enabled:true});assert.equal(first.data.comparison,'root');assert.equal(first.data.changeCounts.A,3)
  await writeFile(path.join(root,'schema.sql'),'CREATE TABLE users(id integer);\nCREATE TABLE accounts(id integer);')
  await writeFile(path.join(root,'client.js'),"\n\nimport './server.js'; fetch('/users');")
  git('add','.');git('commit','-qm','second');const newCommit=git('rev-parse','HEAD')
  const diff=await getCommitDiffSummary(root,{commitId:newCommit,enabled:true,limit:1});assert.equal(diff.data.comparison,'first-parent');assert.equal(diff.data.changeCounts.M,2);assert.equal(diff.data.truncated,true)
  const snapshot=await compareArchitectureSnapshots(root,{oldCommit,newCommit,enabled:true})
  assert.equal(snapshot.data.partial,false);assert.equal(snapshot.data.nodeChanges.added,1);assert.equal(snapshot.data.nodeChanges.removed,0);assert.equal(snapshot.data.relationshipChanges.added,0);assert.equal(snapshot.data.relationshipChanges.removed,0)
  assert.equal(snapshot.data.nodeChanges.changes[0].label,'accounts')
  await writeFile(path.join(root,'client.js'),"fetch('/users');")
  git('add','.');git('commit','-qm','remove import');const third=git('rev-parse','HEAD')
  const imported=await compareArchitectureSnapshots(root,{oldCommit:newCommit,newCommit:third,enabled:true})
  assert.ok(imported.data.relationshipChanges.changes.some(c=>c.change==='removed'&&c.type==='file-import'&&c.status==='verified'))
  assert.equal(git('status','--porcelain'),'');assert.equal(git('rev-parse','HEAD'),third)
  await assert.rejects(getCommitDiffSummary(root,{commitId:newCommit}),/opt-in/)
  await assert.rejects(compareArchitectureSnapshots(root,{oldCommit:'HEAD',newCommit,enabled:true}),/full local/)
  await assert.rejects(getCommitDiffSummary(root,{commitId:'0'.repeat(40),enabled:true}),/nonzero/)
 }finally{await rm(root,{recursive:true,force:true})}
})
