import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {authorizationUrl,newOauthVerifier,oauthChallenge,oauthState,parseOAuthState,exchangeOAuthCode,getOAuthConfiguration,OAUTH_BROKER,OAUTH_CALLBACK,FIREBASE_SCOPE} from '../src/lib/intelligence/oauthProtocol.mjs'
import {createOAuthHandler} from '../backend/devatlas-oauth/handler.mjs'
import {createDesktopOAuth} from '../electron/oauthDesktop.mjs'
import {discoverOAuthGithub,importOAuthGithub} from '../src/lib/intelligence/oauthGithub.mjs'
import {discoverOAuthBackendProjects} from '../src/lib/intelligence/oauthBackend.mjs'

const verifier='A'.repeat(43),code='synthetic-code-1234',token='ghu_'+'A'.repeat(40)
const names=['github','supabase','firebase']
const env=new Map(names.flatMap(provider=>{let prefix='DEVATLAS_OAUTH_'+provider.toUpperCase();return [[prefix+'_ENABLED','true'],[prefix+'_CLIENT_ID','test-client-'+provider],[prefix+'_CLIENT_SECRET','test-secret-'+provider]]}))
const makeRequest=(input,origin='https://skdevforge.github.io')=>new Request(OAUTH_BROKER,{method:input?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined})
test('OAuth state and proof are random, bounded, and fixed to trusted destinations',async()=>{
 const nonce=newOauthVerifier();assert.equal(nonce.length,43);assert.notEqual(nonce,newOauthVerifier())
 const challenge=await oauthChallenge(verifier)
 assert.equal(challenge,createHash('sha256').update(verifier).digest('base64url'))
 const state=oauthState(nonce,12345);assert.deepEqual(parseOAuthState(state),{mode:'desktop',nonce,port:12345})
 assert.equal(parseOAuthState('desktop.'+nonce+'.1'),null)
 for(const provider of names){
  const url=new URL(authorizationUrl(provider,'test-client-id',state,challenge))
  assert.equal(url.searchParams.get('redirect_uri'),OAUTH_CALLBACK)
  assert.equal(url.searchParams.get('state'),state);assert.equal(url.searchParams.get('code_challenge_method'),'S256')
  assert.equal(url.searchParams.has('client_secret'),false)
  if(provider==='firebase')assert.equal(url.searchParams.get('scope'),FIREBASE_SCOPE)
 }
 assert.throws(()=>authorizationUrl('unknown','test-client-id',state,challenge))
})
test('OAuth broker is disabled by default, rejects arbitrary requests and never exposes secrets',async()=>{
 let calls=0
 const handler=createOAuthHandler({env:()=>undefined,fetcher:async()=>{calls++;throw Error('unexpected')}})
 const result=await (await handler(makeRequest())).json()
 assert.deepEqual(result.providers,{github:null,supabase:null,firebase:null})
 assert.equal((await handler(makeRequest({provider:'github',code,verifier}))).status,503)
 assert.equal((await handler(makeRequest({provider:'bad',code,verifier}))).status,400)
 assert.equal((await handler(makeRequest({provider:'github',code,verifier},'https://invalid.example'))).status,403)
 assert.equal(calls,0)
 const enabled=await createOAuthHandler({env:k=>env.get(k)})(makeRequest())
 const body=await enabled.text();assert.match(body,/test-client-github/);assert.doesNotMatch(body,/test-secret/);assert.equal(enabled.headers.get('Cache-Control'),'no-store')
})
test('OAuth broker uses fixed token URLs, PKCE, expiring read-only grants and strips refresh tokens',async()=>{
 const scopes={github:'',supabase:'database:read projects:read',firebase:FIREBASE_SCOPE}
 const tokens={github:token,supabase:'sbp_'+'A'.repeat(40),firebase:'ya29.'+'A'.repeat(40)}
 for(const provider of names){
  const handler=createOAuthHandler({env:k=>env.get(k),fetcher:async(url,options)=>{
   assert.deepEqual(url,{github:'https://github.com/login/oauth/access_token',supabase:'https://api.supabase.com/v1/oauth/token',firebase:'https://oauth2.googleapis.com/token'}[provider]);assert.equal(options.redirect,'error');assert.equal(options.body.get('code_verifier'),verifier);assert.equal(options.body.get('redirect_uri'),OAUTH_CALLBACK)
   return Response.json({access_token:tokens[provider],token_type:'bearer',expires_in:3600,scope:scopes[provider],refresh_token:'never-return-this'})
  }})
  const response=await handler(makeRequest({provider,code,verifier}));assert.equal(response.status,200)
  assert.deepEqual(await response.json(),{provider,accessToken:tokens[provider],expiresIn:900})
 }
 for(const [provider,scope] of [['supabase','database:read projects:read database:write'],['supabase',''],['firebase',FIREBASE_SCOPE+' https://www.googleapis.com/auth/cloud-platform'],['github','repo']]){
  const handler=createOAuthHandler({env:k=>env.get(k),fetcher:async()=>Response.json({access_token:tokens[provider],token_type:'bearer',expires_in:3600,scope})})
  assert.equal((await handler(makeRequest({provider,code,verifier}))).status,403)
 }
})
test('desktop uses the system-browser loopback callback, rejects mismatched state and exchanges once',async()=>{
 let exchanged=0,opened
 const client=createDesktopOAuth({timeoutMs:5000,fetcher:async(url,options)=>{
  assert.equal(url,OAUTH_BROKER)
  if(options.method==='GET')return Response.json({providers:{github:{clientId:'test-github-id'}}})
  const body=JSON.parse(options.body);assert.equal(body.provider,'github');assert.equal(body.code,code)
  assert.equal(await oauthChallenge(body.verifier),opened.searchParams.get('code_challenge'));exchanged++
  return Response.json({provider:'github',accessToken:token,expiresIn:900})
 },openExternal:async url=>{
  opened=new URL(url);const state=opened.searchParams.get('state'),{port}=parseOAuthState(state)
  const uri='http://127.0.0.1:'+port+'/devatlas-oauth'
  assert.equal((await fetch(uri+'?state=wrong&code='+code)).status,400)
  assert.equal((await fetch(uri+'?state='+state+'&code='+code)).status,200)
 }})
 assert.deepEqual(await client.authorize({provider:'github',consent:true}),{accessToken:token,expiresIn:900});assert.equal(exchanged,1)
})
test('OAuth client sanitizes config and rejects malformed exchange response',async()=>{
 const config=await getOAuthConfiguration({fetcher:async()=>Response.json({providers:{github:{clientId:'test-github-id',installUrl:'https://bad.example'},supabase:{clientId:'invalid/secret'}}})})
 assert.deepEqual(config,{github:{clientId:'test-github-id'},supabase:null,firebase:null})
 await assert.rejects(exchangeOAuthCode('github',code,verifier,{fetcher:async()=>Response.json({provider:'firebase',accessToken:token,expiresIn:900})}))
})
test('OAuth GitHub discovers only read-only installations, then imports a selected commit',async()=>{
 const repo='owner/repo',commit='1'.repeat(40),tree='2'.repeat(40),source='import os\n'
 const sha=createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')
 const requests=[]
 const fixtures={'/user':{login:'owner'},'/user/installations':{installations:[{id:1,account:{login:'owner'},permissions:{contents:'read',metadata:'read'}},{id:2,permissions:{contents:'write',metadata:'read'}}],total_count:2},'/user/installations/1/repositories':{repositories:[{full_name:repo,default_branch:'main',private:true,permissions:{pull:true}}],total_count:1},['/repos/'+repo+'/branches/main']:{commit:{sha:commit,commit:{tree:{sha:tree}}}},['/repos/'+repo+'/git/trees/'+tree]:{sha:tree,tree:[{path:'main.py',type:'blob',mode:'100644',sha,size:Buffer.byteLength(source)}]},['/repos/'+repo+'/git/blobs/'+sha]:{sha,encoding:'base64',size:Buffer.byteLength(source),content:Buffer.from(source).toString('base64')}}
 const fetcher=async(url,options)=>{const path=new URL(url).pathname;requests.push(path);assert.equal(options.method,'GET');assert.ok(fixtures[path]);return Response.json(fixtures[path])}
 const found=await discoverOAuthGithub({token,fetcher});assert.deepEqual(found.repositories,[{name:repo,branch:'main',private:true,installationId:1}]);assert.ok(requests.every(p=>!p.startsWith('/repos/')))
 const graph=await importOAuthGithub({token,installationId:1,repository:repo,branch:'main',consent:true,fetcher});assert.equal(graph.commit,commit);assert.equal(graph.files[0].path,'main.py')
 await assert.rejects(importOAuthGithub({token,installationId:2,repository:repo,branch:'main',consent:true,fetcher}))
})
test('OAuth backend project discovery only returns bounded project metadata from fixed GETs',async()=>{
 const found=await discoverOAuthBackendProjects({provider:'firebase',token:'ya29.'+'a'.repeat(40),fetcher:async(url,options)=>{assert.equal(new URL(url).origin,'https://firebase.googleapis.com');assert.equal(options.method,'GET');return Response.json({results:[{projectId:'demo-project',displayName:'Demo',secret:'not-returned'}]})}})
 assert.deepEqual(found,{projects:[{ref:'demo-project',name:'Demo'}],truncated:false})
})
