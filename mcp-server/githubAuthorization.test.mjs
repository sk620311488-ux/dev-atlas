import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {authorizeGithubDevice,createGithubSession,allowsReadOnlyInstallation} from './githubDeviceAuthorization.mjs'
import {importAuthorizedGithubGraph,discoverInstallationRepositories} from './authorizedGithubImport.mjs'
import {parseAuthorizedGraph} from '../src/lib/intelligence/authorizedGithubContract.mjs'
import {readAuthorizedGithubGraph} from './authorizedGithubQuery.mjs'
const token='ghu_mockfixturetoken123456'
const device={device_code:'device_fixture123',user_code:'ABCD-1234',verification_uri:'https://github.com/login/device',expires_in:60,interval:5}
const success={access_token:token,token_type:'bearer',expires_in:28800,refresh_token:'fixture-refresh-do-not-retain',scope:''}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})
function flow(results,{initial=device}={}){
 let now=0,calls=[],delays=[]
 const fetcher=async(url,options)=>{
  calls.push({url,method:options.method,body:options.body?.toString()})
  assert.equal(options.redirect,'error')
  if(url.endsWith('/device/code'))return json(initial)
  if(url.endsWith('/access_token'))return json(results.shift())
  return json({login:'fixture'})
 }
 return {calls,delays,options:{clientId:'Iv1.fixture123',explicitConsent:true,fetcher,clock:()=>now,wait:async ms=>{delays.push(ms);now+=ms},onCode:()=>{}}}
}
test('device flow requests no write scope, respects polling slowdown and keeps credentials out of public session',async()=>{
 const fixture=flow([{error:'authorization_pending'},{error:'slow_down'},success])
 let display
 const session=await authorizeGithubDevice({...fixture.options,onCode:value=>{display=value}})
 assert.deepEqual(display,{verificationUrl:'https://github.com/login/device',userCode:'ABCD-1234',expiresIn:60})
 assert.deepEqual(fixture.delays,[5000,5000,10000])
 assert.match(fixture.calls[0].body,/scope=offline_access/)
 assert.doesNotMatch(JSON.stringify(session),/fixture-refresh|ghu_/)
 session.disconnect()
 await assert.rejects(session.get('/user'),/closed/)
})
test('opt-in, decline, expiration, unsafe URI, classic broad OAuth tokens and cancellation fail closed',async()=>{
 const none=flow([])
 await assert.rejects(authorizeGithubDevice({...none.options,explicitConsent:false}),/consent/)
 assert.equal(none.calls.length,0)
 await assert.rejects(authorizeGithubDevice(flow([{error:'access_denied'}]).options),/declined/)
 await assert.rejects(authorizeGithubDevice(flow([{error:'expired_token'}]).options),/expired/)
 await assert.rejects(authorizeGithubDevice(flow([],{initial:{...device,verification_uri:'https://evil.example'}}).options),/invalid/)
 await assert.rejects(authorizeGithubDevice(flow([{...success,access_token:'gho_fixturebroadtoken'}]).options),/GitHub App/)
 await assert.rejects(authorizeGithubDevice(flow([{...success,scope:'repo'}]).options),/broad OAuth/)
 const controller=new AbortController();controller.abort()
 await assert.rejects(authorizeGithubDevice({...none.options,signal:controller.signal}),/canceled/)
})
test('session restricts URLs, redacts provider errors and handles revoked/rate-limited credentials',async()=>{
 let calls=0
 const session=createGithubSession(token,{fetcher:async(url,options)=>{calls++;assert.equal(url,'https://api.github.com/user');assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.redirect,'error');return json({error:token},401)}})
 await assert.rejects(session.get('/repos/owner/repo/issues'),/Unsupported/)
 await assert.rejects(session.get('https://evil.example/user'),/Unsupported/)
 assert.equal(calls,0)
 await assert.rejects(session.get('/user'),error=>/revoked/.test(error.message)&&!error.message.includes(token))
 await assert.rejects(session.get('/user'),/closed/)
 const limited=createGithubSession(token,{fetcher:async()=>json({},429)})
 await assert.rejects(limited.get('/user'),/rate-limited/)
})
const installation={id:1,permissions:{contents:'read',metadata:'read'},account:{login:'fixture'},repository_selection:'selected',suspended_at:null}
const commit='a'.repeat(40),tree='b'.repeat(40)
const file=(name,content,mode='100644')=>{
 const bytes=Buffer.from(content)
 return {entry:{path:name,type:'blob',mode,size:bytes.length,sha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')},data:bytes.toString('base64')}
}
const client=file('web/client.js',"import {x} from './other'; fetch('/users')")
const other=file('web/other.js','export const x = 1')
const server=file('api/routes.js',"app.get('/users', handle); function handle(){return db.from('users')}")
const sql=file('db/schema.sql','CREATE TABLE users(id integer);')
const secret=file('.env','SECRET_VALUE_DO_NOT_FETCH'),symlink=file('web/link.js','/etc/passwd','120000')
function importFixture({permissions=installation.permissions,wrongBlob=false,truncated=false}={}){
 const calls=[]
 const entries=[client,other,server,sql,secret,symlink]
 const session={get:async(url,query)=>{
  calls.push({url,query})
  if(url==='/user')return {login:'fixture'}
  if(url==='/user/installations')return {total_count:1,installations:[{...installation,permissions}]}
  if(url==='/user/installations/1/repositories')return {total_count:1,repositories:[{full_name:'fixture/private',default_branch:'main',private:true,permissions:{pull:true}}]}
  if(url==='/repos/fixture/private/branches/main')return {commit:{sha:commit,commit:{tree:{sha:tree}}}}
  if(url==='/repos/fixture/private/git/trees/'+tree)return {sha:tree,truncated,tree:entries.map(f=>f.entry)}
  const found=entries.find(f=>url==='/repos/fixture/private/git/blobs/'+f.entry.sha)
  if(found)return {encoding:'base64',sha:found.entry.sha,size:found.entry.size,content:wrongBlob?'AAAA':found.data}
  throw new Error('Unexpected URL '+url)
 }}
 return {session,calls}
}
test('private graph imports only confirmed selected repository, pinned regular blobs; omits raw source',async()=>{
 const fixture=importFixture()
 const graph=await importAuthorizedGithubGraph(fixture.session,{installationId:1,repository:'fixture/private',confirmImport:async selection=>{assert.equal(selection.account,'fixture');assert.equal(selection.branch,'main');return true}})
 assert.equal(graph.commit,commit)
 assert.equal(graph.files.length,4)
 assert.ok(graph.dependencies.some(e=>e.to==='web/other.js'))
 assert.ok(graph.edges.some(e=>e.type==='client-requests-route'))
 assert.ok(graph.edges.some(e=>e.type==='references-data'))
 assert.ok(!fixture.calls.some(req=>req.url.endsWith(secret.entry.sha)||req.url.endsWith(symlink.entry.sha)))
 assert.doesNotMatch(JSON.stringify(graph),/SECRET_VALUE_DO_NOT_FETCH|\/etc\/passwd|export const x|return db\.from/)
 assert.deepEqual(parseAuthorizedGraph(JSON.stringify(graph)),graph)
 const tmp=await mkdtemp(path.join(os.tmpdir(),'devatlas-authorized-'))
 try{
  const snapshotPath=path.join(tmp,'graph.json');await writeFile(snapshotPath,JSON.stringify(graph))
  await assert.rejects(readAuthorizedGithubGraph({snapshotPath}),/opt-in|requires/)
  const result=await readAuthorizedGithubGraph({snapshotPath,enabled:true,limit:1})
  assert.equal(result.files.length,1)
  assert.equal(result.partial,true)
  assert.ok(result.edges.every(edge=>result.nodes.some(n=>n.id===edge.from)&&result.nodes.some(n=>n.id===edge.to)))
 }finally{await rm(tmp,{recursive:true,force:true})}
})
test('rejects elevated install permissions, unlisted repos, declined import, malformed blob and incomplete tree',async()=>{
 assert.equal(allowsReadOnlyInstallation(installation),true)
 assert.equal(Boolean(allowsReadOnlyInstallation({...installation,permissions:{...installation.permissions,issues:'write'}})),false)
 const broad=importFixture({permissions:{contents:'write',metadata:'read'}})
 await assert.rejects(discoverInstallationRepositories(broad.session,1),/read access/)
 const fixture=importFixture()
 await assert.rejects(importAuthorizedGithubGraph(fixture.session,{installationId:1,repository:'fixture/not-selected',confirmImport:()=>true}),/not in/)
 await assert.rejects(importAuthorizedGithubGraph(fixture.session,{installationId:1,repository:'fixture/private',confirmImport:()=>false}),/canceled/)
 assert.ok(!fixture.calls.some(req=>req.url.includes('/branches/')))
 await assert.rejects(importAuthorizedGithubGraph(importFixture({wrongBlob:true}).session,{installationId:1,repository:'fixture/private',confirmImport:()=>true}),/blob/)
 await assert.rejects(importAuthorizedGithubGraph(importFixture({truncated:true}).session,{installationId:1,repository:'fixture/private',confirmImport:()=>true}),/truncated/)
})
