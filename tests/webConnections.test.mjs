import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {discoverWebGithubRepositories,importWebGithubGraph,readWebBackendMetadata} from '../src/lib/intelligence/webConnections.mjs'
const token='github_pat_'+'A'.repeat(30)
const commit='1'.repeat(40),tree='2'.repeat(40)
const source='import os\nprint("private-source-body")\n'
const blob=createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')
const project='owner/private-repo'
const fixture={
 '/user':{login:'owner'},
 ['/repos/'+project]:{full_name:project,private:true,default_branch:'main'},
 ['/repos/'+project+'/branches/main']:{commit:{sha:commit,commit:{tree:{sha:tree}}}},
 ['/repos/'+project+'/git/trees/'+tree]:{sha:tree,tree:[{path:'app.py',type:'blob',mode:'100644',size:Buffer.byteLength(source),sha:blob},{path:'.env',type:'blob',mode:'100644',size:3,sha:'3'.repeat(40)}]},
 ['/repos/'+project+'/git/blobs/'+blob]:{sha:blob,encoding:'base64',size:Buffer.byteLength(source),content:Buffer.from(source).toString('base64')}
}
test('web GitHub authenticates and imports pinned verified blobs with GET only',async()=>{
 const calls=[]
 const result=await importWebGithubGraph({repository:project,token,consent:true,fetchImpl:async(url,options)=>{
  const u=new URL(url);calls.push(u.pathname)
  assert.equal(u.origin,'https://api.github.com');assert.equal(options.method,'GET')
  assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store')
  assert.ok(fixture[u.pathname]);return Response.json(fixture[u.pathname])
 }})
 assert.equal(result.account,'owner');assert.equal(result.graph.commit,commit)
 assert.deepEqual(result.graph.files,[{path:'app.py',language:'python'}])
 assert.deepEqual(calls,Object.keys(fixture));assert.doesNotMatch(JSON.stringify(result),/private-source-body|github_pat_/)
})
test('web GitHub rejects no consent, classic tokens, malicious repository, abort before network',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected network')}
 for(const changes of [{consent:false},{token:'ghp_broad'},{repository:'owner/../repo'},{signal:AbortSignal.abort()}]){
  await assert.rejects(importWebGithubGraph({repository:project,token,consent:true,fetchImpl,...changes}))
 }
 assert.equal(calls,0)
})
test('web GitHub rejects unverified blob and repository mismatch, never follows redirects',async()=>{
 for(const change of ['blob','repository','redirect']){
  await assert.rejects(importWebGithubGraph({repository:project,token,consent:true,fetchImpl:async(url,options)=>{
   assert.equal(options.redirect,'error')
   const path=new URL(url).pathname
   if(change==='repository'&&path==='/repos/'+project)return Response.json({full_name:'other/repo',default_branch:'main'})
   if(change==='blob'&&path.endsWith(blob))return Response.json({...fixture[path],content:Buffer.from(source.replace('private','changed')).toString('base64')})
   if(change==='redirect')return new Response(null,{status:302,headers:{Location:'https://untrusted.example'}})
   return Response.json(fixture[path])
  }}))
 }
})
test('web backend permits scoped-token formats and strips provider responses',async()=>{
 for(const [provider,projectRef,token,body,expected] of [
  ['supabase','abcdefghijklmnopqrst','sbp_'+'a'.repeat(32),{definitions:{items:{properties:{id:{default:'secret'}}}}},{objects:[{name:'items',columns:['id']}],truncated:false}],
  ['firebase','demo-project','ya29.'+'a'.repeat(30),{projectId:'demo-project',state:'ACTIVE',secret:'private'},{projectId:'demo-project',state:'ACTIVE'}]
 ]){
  const result=await readWebBackendMetadata({provider,projectRef,token,consent:true,fetchImpl:async(url,options)=>{
   assert.equal(new URL(url).origin,provider==='supabase'?'https://api.supabase.com':'https://firebase.googleapis.com')
   assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error')
   return Response.json(body)
  }})
  assert.deepEqual(result.metadata,expected);assert.ok(!JSON.stringify(result).includes(token))
 }
})
test('web backend rejects service role, secret keys and no consent before network',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++}
 for(const token of ['eyJhbGciOiJIUzI1NiJ9.abc.xyz','sb_secret_aaaa','service-role','-----BEGIN PRIVATE KEY-----']){
  await assert.rejects(readWebBackendMetadata({provider:'supabase',projectRef:'abcdefghijklmnopqrst',token,consent:true,fetchImpl}))
 }
 await assert.rejects(readWebBackendMetadata({provider:'firebase',projectRef:'demo-project',token:'ya29.'+'a'.repeat(30),consent:false,fetchImpl}))
 assert.equal(calls,0)
})

test('GitHub discovery lists authorized repositories without downloading source',async()=>{
 const calls=[]
 const items=Array.from({length:100},(_,i)=>({full_name:'owner/repo-'+i,default_branch:'main',private:i%2===0,permissions:{pull:true}}))
 const result=await discoverWebGithubRepositories({token,consent:true,fetchImpl:async(url,options)=>{
  const u=new URL(url);calls.push(u.pathname);assert.equal(u.origin,'https://api.github.com');assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit')
  if(u.pathname==='/user')return Response.json({login:'owner'})
  assert.equal(u.pathname,'/user/repos');assert.equal(u.searchParams.get('per_page'),'100')
  return Response.json(u.searchParams.get('page')==='1'?items:[items[0],{full_name:'org/new',default_branch:'release',private:true,description:'private metadata omitted'},{full_name:'org/no-read',default_branch:'main',private:true,permissions:{pull:false}},{full_name:'owner/../unsafe',default_branch:'main',private:false}])
 }})
 assert.deepEqual(calls,['/user','/user/repos','/user/repos'])
 assert.equal(result.repositories.length,101);assert.equal(result.account,'owner');assert.equal(result.truncated,false)
 assert.deepEqual(result.repositories.at(-1),{name:'org/new',branch:'release',private:true})
 assert.doesNotMatch(JSON.stringify(result),/github_pat_|description|private metadata omitted/)
})
test('GitHub discovery rejects absent consent, invalid token, abort and malformed response',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;throw new Error('unexpected')}
 for(const input of [{consent:false},{token:'ghp_broad'},{signal:AbortSignal.abort()}])await assert.rejects(discoverWebGithubRepositories({token,consent:true,fetchImpl,...input}))
 assert.equal(calls,0)
 await assert.rejects(discoverWebGithubRepositories({token,consent:true,fetchImpl:async url=>Response.json(new URL(url).pathname==='/user'?{login:'owner'}:{bad:'response'})}))
})
test('GitHub discovery caps pagination at five requests and surfaces truncation',async()=>{
 let pages=0
 const result=await discoverWebGithubRepositories({token,consent:true,fetchImpl:async url=>{
  if(new URL(url).pathname==='/user')return Response.json({login:'owner'})
  pages++;return Response.json(Array.from({length:100},(_,i)=>({full_name:'owner/r-'+pages+'-'+i,default_branch:'main',private:true})))
 }})
 assert.equal(pages,5);assert.equal(result.repositories.length,500);assert.equal(result.truncated,true)
})
