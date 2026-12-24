import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {createDesktopVault} from '../electron/desktopVault.mjs'
import {createRememberedGithub} from '../electron/rememberedGithub.mjs'
import {createOAuthHandler} from '../backend/devatlas-oauth/handler.mjs'
import {exchangeRememberedGithub,refreshRememberedGithub,OAUTH_BROKER} from '../src/lib/intelligence/oauthProtocol.mjs'
import {createMcpConfiguration} from '../src/lib/mcpSetup.mjs'
const token='ghu_'+'a'.repeat(40),refreshToken='ghr_'+'r'.repeat(40),rotated='ghr_'+'z'.repeat(40)
const fixture={schemaVersion:1,kind:'authorized-github-graph',repository:'owner/private-test',branch:'main',commit:'a'.repeat(40),generatedAt:'2026-12-24T12:00:00Z',files:[{path:'src/main.ts',language:'TypeScript'}],dependencies:[],nodes:[],edges:[],partial:false}
const key=randomBytes(32)
const safeStorage={isEncryptionAvailable:()=>true,encryptString:value=>{const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);const body=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),body])},decryptString:data=>{const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));cipher.setAuthTag(data.subarray(12,28));return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString()}}
const grant={accessToken:token,expiresIn:60,refreshToken,refreshExpiresIn:3600}
test('encrypted graph vault persists across instances, replaces same repository branch, deletes safely; no plaintext fallback',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-vault-'))
 try{
  const vault=createDesktopVault({root,safeStorage,platform:'win32'})
  const item=await vault.graphSave({...fixture,token:'must-not-save'})
  const reopened=createDesktopVault({root,safeStorage,platform:'win32'})
  assert.deepEqual(await reopened.graphLoad(item.id),fixture)
  assert.equal((await reopened.graphList())[0].repository,fixture.repository)
  const f=await readFile(path.join(root,'private-local-v1','graphs',item.id+'.bin'))
  assert.equal(f.includes(Buffer.from(fixture.repository)),false)
  await reopened.graphSave({...fixture,commit:'b'.repeat(40)})
  assert.equal((await reopened.graphList()).length,1)
  await assert.rejects(reopened.graphLoad('../github'))
  await reopened.graphDelete(item.id);assert.deepEqual(await reopened.graphList(),[])
  await assert.rejects(createDesktopVault({root,safeStorage,platform:'linux'}).graphSave(fixture))
  assert.deepEqual(await readdir(path.join(root,'private-local-v1','graphs')),[])
 }finally{await rm(root,{recursive:true,force:true})}
})
test('remembered GitHub session restores after restart, refreshes once when expired, never returns secrets and forget removes vault',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-session-'));let now=100000,refreshes=0,authorized=0
 const options={vault:createDesktopVault({root,safeStorage,platform:'win32'}),oauth:{authorize:async input=>{assert.equal(input.remember,true);authorized++;return grant},cancel:()=>true},discover:async({token})=>{assert.match(token,/^ghu_/);return {account:'owner',repositories:[],truncated:false,installations:0}},importGraph:async({consent})=>{assert.equal(consent,true);return fixture},refresh:async(old)=>{assert.equal(old,refreshToken);refreshes++;return {...grant,refreshToken:rotated}},clock:()=>now}
 try{
  const first=createRememberedGithub(options);const state=await first.authorize({remember:true,consent:true})
  assert.equal(state.remembered,true);assert.equal(JSON.stringify(state).includes(token),false)
  const bytes=await readFile(path.join(root,'private-local-v1','github.bin'));assert.equal(bytes.includes(Buffer.from(refreshToken)),false)
  first.cancel()
  const second=createRememberedGithub(options);assert.equal((await second.resume()).discovery.account,'owner');assert.equal(authorized,1);assert.equal(refreshes,0)
  now+=90000;assert.equal((await second.resume()).remembered,true);assert.equal(refreshes,1);assert.equal((await options.vault.sessionLoad()).refreshToken,rotated)
  await assert.rejects(second.build({consent:false}))
  assert.deepEqual(await second.build({consent:true}),fixture)
  await second.forget();assert.equal(await options.vault.sessionLoad(),null);assert.equal(await createRememberedGithub(options).resume(),null)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('desktop refresh broker rejects browser refresh, preserves existing browser behavior, rotates only bounded GitHub grants',async()=>{
 const env=new Map([['DEVATLAS_OAUTH_GITHUB_ENABLED','true'],['DEVATLAS_OAUTH_GITHUB_CLIENT_ID','mock-client-id'],['DEVATLAS_OAUTH_GITHUB_CLIENT_SECRET','test-secret']])
 const requests=[]
 const handler=createOAuthHandler({env:k=>env.get(k),fetcher:async(url,opts)=>{
  assert.equal(url,'https://github.com/login/oauth/access_token')
  const action=opts.body.get('grant_type');requests.push(action)
  if(action==='refresh_token')assert.equal(opts.body.get('refresh_token'),refreshToken)
  else assert.equal(opts.body.get('code_verifier'),'A'.repeat(43))
  return Response.json({access_token:token,token_type:'bearer',expires_in:28800,scope:'',refresh_token:action==='refresh_token'?rotated:refreshToken,refresh_token_expires_in:15897600})
 }})
 const transport=(url,opts)=>handler(new Request(url,opts))
 const browser=await handler(new Request(OAUTH_BROKER,{method:'POST',headers:{'content-type':'application/json',Origin:'https://skdevforge.github.io'},body:JSON.stringify({provider:'github',code:'test-code',verifier:'A'.repeat(43)})}))
 assert.deepEqual(await browser.json(),{provider:'github',accessToken:token,expiresIn:900})
 const deny=await handler(new Request(OAUTH_BROKER,{method:'POST',headers:{'content-type':'application/json',Origin:'https://skdevforge.github.io'},body:JSON.stringify({provider:'github',rememberDesktop:true,refreshToken})}))
 assert.equal(deny.status,403)
 const fresh=await exchangeRememberedGithub('test-code','A'.repeat(43),{fetcher:transport})
 assert.equal(fresh.refreshToken,refreshToken);assert.equal(fresh.expiresIn,28800)
 assert.equal((await refreshRememberedGithub(refreshToken,{fetcher:transport})).refreshToken,rotated)
 assert.deepEqual(requests,['authorization_code','authorization_code','refresh_token'])
})
test('MCP configs use argument arrays with Windows paths and opt-in graph metadata; no shell or credentials',()=>{
 const input={cliPath:'C:\\Users\\Developer\\AppData\\Roaming\\npm\\node_modules\\@skdevforge\\devatlas-cli\\cli\\devatlas.mjs',repositoryPath:'D:\\Projects\\my app'}
 const v=JSON.parse(createMcpConfiguration({...input,client:'vscode'}))
 assert.deepEqual(v.servers.devatlas,{type:'stdio',command:'node',args:[input.cliPath,'mcp',input.repositoryPath]})
 const c=JSON.parse(createMcpConfiguration({...input,client:'claude',snapshotPath:'D:\\Private\\graph.json'}))
 assert.equal(c.mcpServers.devatlas.env.DEVATLAS_AUTHORIZED_GITHUB,'1')
 assert.throws(()=>createMcpConfiguration({...input,client:'cursor',repositoryPath:'relative/path'}))
})
test('cancel during token rotation preserves the newly issued refresh token before the next resume',async()=>{
 let now=100000,saved=null,begin,finish
 const started=new Promise(resolve=>begin=resolve),gate=new Promise(resolve=>finish=resolve)
 const vault={available:()=>true,sessionLoad:async()=>saved,sessionSave:async value=>{saved=value},sessionForget:async()=>{saved=null}}
 const options={vault,oauth:{authorize:async()=>grant,cancel:()=>true},discover:async()=>({account:'owner',repositories:[]}),clock:()=>now,refresh:async()=>{begin();await gate;return {...grant,refreshToken:rotated}}}
 const manager=createRememberedGithub(options)
 await manager.authorize({remember:true,consent:true});now+=90000
 const operation=manager.resume();await started;manager.cancel();finish()
 await assert.rejects(operation,/canceled/i);assert.equal(saved.refreshToken,rotated)
 assert.equal((await createRememberedGithub(options).resume()).remembered,true)
 await manager.forget();assert.equal(saved,null)
})
