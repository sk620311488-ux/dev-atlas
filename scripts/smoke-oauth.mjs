// End-to-end browser OAuth using synthetic provider/broker responses. No real accounts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {startLocalWeb} from '../cli/localWeb.mjs'
import {OAUTH_CALLBACK,OAUTH_BROKER,FIREBASE_SCOPE} from '../src/lib/intelligence/oauthProtocol.mjs'
const site='https://skdevforge.github.io/dev-atlas/'
const local=await startLocalWeb({root:'dist',port:0})
const localOrigin='http://127.0.0.1:'+local.address().port
const allowedHeaders={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,accept,content-type,x-github-api-version'}
let browser
try{
 browser=await chromium.launch({headless:true})
 const context=await browser.newContext({viewport:{width:1440,height:940}})
 const codes=new Map(),exchanges=[],requests=[],errors=[],callbackLoads=[]
 context.on('page',popup=>{popup.on('pageerror',e=>errors.push(e.message));popup.on('requestfailed',req=>{const url=new URL(req.url());if(url.origin==='https://skdevforge.github.io'&&url.pathname.includes('oauth-callback'))errors.push('Callback request failed: '+url.pathname+' '+req.failure()?.errorText)})})
 const token={github:'ghu_'+'a'.repeat(40),supabase:'sbp_'+'a'.repeat(40),firebase:'ya29.'+'a'.repeat(40)}
 await context.route(site+'**',async route=>{
  const u=new URL(route.request().url())
  const path=u.pathname.slice('/dev-atlas'.length)
  if(path.includes('oauth-callback'))callbackLoads.push(path)
  const response=await fetch(localOrigin+(path||'/'))
  await route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'text/plain',body:Buffer.from(await response.arrayBuffer())})
 })
 const endpoints={github:'https://github.com/login/oauth/authorize',supabase:'https://api.supabase.com/v1/oauth/authorize',firebase:'https://accounts.google.com/o/oauth2/v2/auth'}
 for(const [provider,url] of Object.entries(endpoints))await context.route(url+'?**',async route=>{
  const u=new URL(route.request().url())
  assert.equal(u.searchParams.get('redirect_uri'),OAUTH_CALLBACK)
  assert.equal(u.searchParams.get('code_challenge_method'),'S256')
  assert.match(u.searchParams.get('state'),/^web\.[A-Za-z0-9_-]{43}$/)
  if(provider==='firebase')assert.equal(u.searchParams.get('scope'),FIREBASE_SCOPE)
  const code='mock-'+provider+'-code'
  codes.set(code,u.searchParams.get('code_challenge'))
  const callback=new URL(OAUTH_CALLBACK);callback.searchParams.set('state',u.searchParams.get('state'));callback.searchParams.set('code',code)
  // A scripted mock authorization page makes a fresh navigation, so Playwright
  // intercepts the hosted callback assets (redirect chains can bypass routing).
  await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script>location.replace('+JSON.stringify(callback.href)+')</script>'})
 })
 await context.route(OAUTH_BROKER,async route=>{
  const req=route.request()
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:allowedHeaders})
  if(req.method()==='GET')return route.fulfill({json:{providers:Object.fromEntries(Object.keys(token).map(p=>[p,{clientId:'mock-client-'+p}]))},headers:allowedHeaders})
  const data=req.postDataJSON();assert.equal(data.code,'mock-'+data.provider+'-code');assert.equal(createHash('sha256').update(data.verifier).digest('base64url'),codes.get(data.code));exchanges.push(data.provider)
  return route.fulfill({json:{provider:data.provider,accessToken:token[data.provider],expiresIn:900},headers:allowedHeaders})
 })
 const repo='owner/demo',sha='1'.repeat(40),tree='2'.repeat(40),source='import os\n',blob=createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')
 const fixture={'/user':{login:'owner'},'/user/installations':{installations:[{id:1,account:{login:'owner'},permissions:{contents:'read',metadata:'read'}}],total_count:1},'/user/installations/1/repositories':{repositories:[{full_name:repo,default_branch:'main',private:true,permissions:{pull:true}}],total_count:1},['/repos/'+repo+'/branches/main']:{commit:{sha,commit:{tree:{sha:tree}}}},['/repos/'+repo+'/git/trees/'+tree]:{sha:tree,tree:[{path:'main.py',type:'blob',mode:'100644',sha:blob,size:Buffer.byteLength(source)}]},['/repos/'+repo+'/git/blobs/'+blob]:{sha:blob,encoding:'base64',size:Buffer.byteLength(source),content:Buffer.from(source).toString('base64')}}
 await context.route('https://api.github.com/**',async route=>{const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:allowedHeaders});const path=new URL(req.url()).pathname;requests.push(path);assert.ok(fixture[path]);return route.fulfill({json:fixture[path],headers:allowedHeaders})})
 await context.route('https://api.supabase.com/v1/projects**',async route=>{const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:allowedHeaders});const path=new URL(req.url()).pathname;return route.fulfill({json:path==='/v1/projects'?[{ref:'abcdefghijklmnopqrst',name:'Demo'}]:{definitions:{items:{properties:{id:{}}}}},headers:allowedHeaders})})
 await context.route('https://firebase.googleapis.com/**',async route=>{const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:allowedHeaders});const path=new URL(req.url()).pathname;return route.fulfill({json:path==='/v1beta1/projects'?{results:[{projectId:'demo-project',displayName:'Demo'}]}:{projectId:'demo-project',state:'ACTIVE'},headers:allowedHeaders})})
 const page=await context.newPage()
 page.setDefaultTimeout(15000)
 await page.goto(site+'#workspace')
 await page.locator('[data-nav="Code Atlas"]').click()
 await page.getByRole('button',{name:'Private GitHub repo'}).click()
 assert.equal(await page.getByLabel('Fine-grained GitHub access token').isVisible(),false)
 await page.getByRole('button',{name:'Continue with GitHub'}).click()
 await page.getByRole('dialog',{name:'Build your graph'}).getByRole('button',{name:'Continue as guest'}).click()
 await page.getByText('Connected as owner',{exact:true}).waitFor().catch(async error=>{
  console.error('OAuth diagnostic',JSON.stringify({callbacks:callbackLoads,codes:[...codes.keys()],exchanges,requests,errors,sessionStatus:await page.locator('.connection-panel [role=status]').allTextContents(),tabs:context.pages().map(p=>{const u=new URL(p.url());return u.origin+u.pathname})}))
  throw error
 })
 assert.ok(requests.every(x=>!x.startsWith('/repos/')))
 await page.getByLabel('Repository',{exact:true}).selectOption(repo)
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Build repository graph'}).click()
 const graphRegion=page.getByRole('region',{name:'Authorized repository graph'})
 await graphRegion.waitFor()
 assert.equal(await graphRegion.getByRole('button',{name:'Modules',exact:true}).getAttribute('aria-pressed'),'true')
 await graphRegion.getByRole('button',{name:'All files',exact:true}).click()
 assert.equal(await graphRegion.locator('[data-repository-node]').count(),1)
 await graphRegion.getByRole('button',{name:'main.py',exact:true}).click()
 assert.ok(await graphRegion.getByText('Selected file',{exact:true}).isVisible())
 await page.locator('[data-nav="Full-stack Atlas"]').click()
 assert.ok(await graphRegion.isVisible())
 await page.getByRole('button',{name:'Connect backend'}).click()
 const fullBackend=page.getByRole('region',{name:'Connected backend metadata'})
 assert.equal(await fullBackend.getByLabel('Provider access token').isVisible(),false)
 await fullBackend.getByRole('button',{name:'Connect Supabase'}).click()
 await fullBackend.getByLabel('Project',{exact:true}).selectOption('abcdefghijklmnopqrst')
 await fullBackend.getByRole('checkbox').check()
 await fullBackend.getByRole('button',{name:'Build project graph'}).click()
 await fullBackend.getByRole('region',{name:'Supabase metadata graph'}).waitFor()
 assert.ok(await graphRegion.isVisible())
 await page.getByRole('button',{name:'Close backend'}).click()
 await page.locator('[data-nav="Connections"]').click()
 await page.getByRole('button',{name:'Authorize GitHub'}).click()
 assert.ok(await graphRegion.isVisible())
 await page.getByRole('button',{name:'All connections'}).click()
 for(const [provider,button,name,ref] of [['Firebase','Continue with Google','Firebase metadata graph','demo-project']]){
  await page.getByRole('button',{name:'Authorize '+provider}).click()
  assert.equal(await page.getByLabel('Provider access token').isVisible(),false)
  await page.getByRole('button',{name:button}).click()
  await page.getByLabel('Project',{exact:true}).selectOption(ref)
  await page.getByRole('checkbox').check()
  await page.getByRole('button',{name:'Build project graph'}).click()
  await page.getByRole('region',{name}).waitFor()
  await page.getByRole('button',{name:'All connections'}).click()
 }
 assert.deepEqual(exchanges,['github','supabase','firebase'])
 assert.deepEqual(errors,[])
 assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).match(/ghu_|sbp_aaaaaaaa|ya29\./)))
 console.log('OAuth browser popup, callback, PKCE exchange, repository/project selection and graph smoke passed for all 3 simulated providers.')
}finally{await browser?.close();await new Promise(resolve=>local.close(resolve))}
