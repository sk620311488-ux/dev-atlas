// Production bundle integration tests, with isolated browser storage and local
// source fixtures. No public GitHub tokens, real provider credentials or email.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLocalWeb} from '../cli/localWeb.mjs'
import {mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const server=await startLocalWeb({root:'dist',port:0})
let browser
const origin='http://127.0.0.1:'+server.address().port
const projectKey='dev-atlas.projects.v1', graphKey='dev-atlas.repository-relationships.v1'
const errors=[]
const file=(name,content)=>({name,mimeType:'text/javascript',buffer:Buffer.from(content)})
try{
 browser=await chromium.launch({headless:true})
 await mkdir('test-artifacts',{recursive:true})
 const page=await browser.newPage({viewport:{width:1440,height:940}})
 page.setDefaultTimeout(10000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin)
 await page.getByRole('button',{name:'Try in browser'}).click()
 const go=async id=>{
   const nav=page.locator('[data-nav='+JSON.stringify(id)+']')
   if(!await nav.isVisible())await page.locator('.nav-more').click()
   await nav.click()
   await page.waitForFunction(id=>document.querySelector('.breadcrumb strong')?.textContent===id,id)
   assert.equal(await nav.getAttribute('aria-current'),'page')
   assert.ok(await page.locator('main h1').isVisible())
 }
 assert.equal(await page.locator('.nav-primary .nav-item:visible').count(),4)
 assert.equal(await page.locator('#advanced-tools').isVisible(),false)
 assert.ok(await page.getByText('Start your first project').isVisible())
 await page.screenshot({path:'test-artifacts/desktop-overview.png'})
 await go('Projects')
 await page.getByRole('button',{name:/New project/}).click()
 const dialog=page.getByRole('dialog')
 await dialog.getByLabel('Project name').fill('Smoke project')
 await dialog.getByLabel('Technologies').fill('TypeScript, Node.js')
 await dialog.getByRole('button',{name:/Create project/}).click()
 await page.getByText('Smoke project',{exact:true}).waitFor()
 await page.reload()
 await page.getByText('Smoke project',{exact:true}).waitFor()
 await go('Projects')
 await page.getByRole('button',{name:/New project/}).click()
 await page.keyboard.press('Escape')
 assert.equal(await page.getByRole('dialog').count(),0)
 await go('Code Atlas')
 await page.locator('.repository-file-input').setInputFiles([file('client.js',"import './server.js'"),file('server.js','export const x=1')])
 await page.getByText(/1 verified dependency edges are now indexed/).waitFor()
 const graph=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),graphKey)
 assert.equal(graph.graph.edges.length,1)
 await page.reload()
 await go('Code Atlas')
 await page.locator('.repository-index').waitFor()
 assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).graph.edges.length,graphKey),1)
 // The UI must render the restored relationship rather than only raw storage.
 await page.getByText('1 VERIFIED CONNECTIONS',{exact:true}).waitFor()
 await go('Full-stack Atlas')
 const full=page.locator('.full-stack-atlas')
 await full.locator('input[type=file][accept]').setInputFiles([file('client.ts',"export async function load(){ return fetch('/api/users') }"),file('routes.ts',"app.get('/api/users', getUsers)\nfunction getUsers(req,res){ res.json([]) }")])
 await full.getByText(/Analysis finished/).waitFor()
 await full.locator('.full-stack-node-list button[data-layer="api-client-call"]').first().click()
 await full.locator('.layer-path-scroll').waitFor()
 assert.ok(await full.locator('.layer-path-scroll button').count()>=2)
 await full.getByRole('button',{name:'Dark view'}).click()
 assert.ok(await full.evaluate(el=>el.classList.contains('full-stack-dark')))
 await page.screenshot({path:'test-artifacts/desktop-full-stack.png'})
 await go('Overview');await go('Full-stack Atlas')
 assert.ok(await full.locator('.layer-path-scroll').isVisible())
 for(const id of ['Atlas Graph','Git History','Pre-push Risk','Connections','Knowledge Library','Technology Tracker','Timeline','Storage Health'])await go(id)
 // Provider authorizations use isolated synthetic API responses. No network
 // credentials or actual projects are requested.
 await go('Connections')
 const githubRepo='owner/smoke-repo', commit='1'.repeat(40), tree='2'.repeat(40)
 const blobs=[['app.py','import helper\n'],['helper.py','def helper(): return 1\n']].map(([path,source])=>{
  const bytes=Buffer.from(source),sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
  return {path,sha,bytes}
 })
 const fixtures={
  '/user':{login:'owner'},
  ['/repos/'+githubRepo]:{full_name:githubRepo,private:true,default_branch:'main'},
  ['/repos/'+githubRepo+'/branches/main']:{commit:{sha:commit,commit:{tree:{sha:tree}}}},
  ['/repos/'+githubRepo+'/git/trees/'+tree]:{sha:tree,tree:blobs.map(b=>({path:b.path,sha:b.sha,type:'blob',mode:'100644',size:b.bytes.length}))},
  ...Object.fromEntries(blobs.map(b=>['/repos/'+githubRepo+'/git/blobs/'+b.sha,{sha:b.sha,encoding:'base64',size:b.bytes.length,content:b.bytes.toString('base64')}]))
 }
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,accept','access-control-allow-methods':'GET,OPTIONS'}
 await page.route('https://api.github.com/**',async route=>{
   const req=route.request()
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
   assert.equal(req.method(),'GET')
   const body=fixtures[new URL(req.url()).pathname]
   assert.ok(body,'Unexpected GitHub request')
   return route.fulfill({json:body,headers})
 })
 await page.route('https://api.supabase.com/**',async route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
   assert.equal(route.request().method(),'GET')
   return route.fulfill({json:{definitions:{items:{properties:{id:{},name:{}}},users:{properties:{id:{}}}}},headers})
 })
 await page.route('https://firebase.googleapis.com/**',async route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
   assert.equal(route.request().method(),'GET')
   return route.fulfill({json:{projectId:'demo-project',state:'ACTIVE'},headers})
 })
 const authorize=async(name)=>{
   await page.getByRole('button',{name:'Authorize '+name,exact:false}).first().click()
 }
 assert.equal(await page.locator('.provider-authorize').count(),3)
 await page.screenshot({path:'test-artifacts/connections.png'})
 await authorize('GitHub')
 await page.getByLabel('Repository',{exact:true}).fill(githubRepo)
 await page.getByLabel('Fine-grained GitHub access token').fill('github_pat_'+'A'.repeat(30))
 assert.equal(await page.getByRole('button',{name:'Authorize & build graph'}).isDisabled(),true)
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Authorize & build graph'}).click()
 const githubGraph=page.getByRole('region',{name:'Authorized repository graph'})
 await githubGraph.waitFor()
 assert.ok(await githubGraph.getByText('app.py',{exact:true}).isVisible())
 assert.ok(await githubGraph.getByText(/helper.py/).isVisible())
 await page.getByRole('button',{name:'All connections'}).click()
 await githubGraph.waitFor({state:'detached'})
 await authorize('Supabase')
 await page.getByLabel('Supabase project reference').fill('abcdefghijklmnopqrst')
 await page.getByLabel('Provider access token').fill('sbp_'+'a'.repeat(32))
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Authorize & build graph'}).click()
 const supabaseGraph=page.getByRole('region',{name:'Supabase metadata graph'})
 await supabaseGraph.waitFor()
 assert.ok(await supabaseGraph.getByText('items',{exact:true}).isVisible())
 assert.ok(await supabaseGraph.getByText('name',{exact:true}).isVisible())
 await supabaseGraph.getByRole('button',{name:/users/}).click()
 assert.equal(await supabaseGraph.getByText('name',{exact:true}).count(),0)
 await page.screenshot({path:'test-artifacts/supabase-graph.png'})
 await page.getByRole('button',{name:'All connections'}).click()
 await authorize('Firebase')
 await page.getByLabel('Firebase project ID').fill('demo-project')
 await page.getByLabel('Provider access token').fill('ya29.'+'a'.repeat(30))
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Authorize & build graph'}).click()
 const firebaseGraph=page.getByRole('region',{name:'Firebase metadata graph'})
 await firebaseGraph.waitFor()
 assert.ok(await firebaseGraph.getByText('ACTIVE',{exact:true}).isVisible())
 assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).match(/github_pat_|sbp_aaaaaaaa|ya29\./)))
 await page.getByRole('button',{name:'All connections'}).click()
 await firebaseGraph.waitFor({state:'detached'})
 // Corrupt-record regression: a valid record is displayed without destroying
 // the unreadable record, and creating another project must not overwrite it.
 const raw=await page.evaluate(key=>{const entries=JSON.parse(localStorage.getItem(key));entries.push({id:'broken'});const raw=JSON.stringify(entries);localStorage.setItem(key,raw);return raw},projectKey)
 await page.reload()
 await page.getByText(/Automatic saving is paused/).waitFor()
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),projectKey),raw)
 await go('Projects')
 await page.getByRole('button',{name:/New project/}).click()
 await page.waitForFunction(()=>document.querySelector('.breadcrumb strong')?.textContent==='Storage Health')
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),projectKey),raw)
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 mobile.on('pageerror',e=>errors.push(e.message))
 await mobile.goto(origin+'/#workspace')
 await mobile.getByRole('button',{name:'Open navigation'}).waitFor()
 assert.equal(await mobile.locator('#primary-navigation').isVisible(),false)
 assert.ok((await mobile.locator('.workspace-sidebar').boundingBox()).height<=105)
 await mobile.getByRole('button',{name:'Open navigation'}).click()
 assert.equal(await mobile.locator('.nav-primary .nav-item:visible').count(),4)
 assert.equal(await mobile.locator('#advanced-tools').isVisible(),false)
 await mobile.screenshot({path:'test-artifacts/mobile-menu.png'})
 await mobile.locator('.nav-more').click()
 await mobile.locator('[data-nav="Connections"]').click()
 assert.equal(await mobile.locator('#primary-navigation').isVisible(),false)
 assert.equal(await mobile.locator('.provider-authorize').count(),3)
 await mobile.getByRole('button',{name:'Authorize Firebase'}).click()
 await mobile.getByLabel('Firebase project ID').waitFor()
 await mobile.getByRole('button',{name:'All connections'}).click()
 await mobile.getByRole('button',{name:'Open navigation'}).click()
 await mobile.locator('[data-nav="Overview"]').click()
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await mobile.screenshot({path:'test-artifacts/mobile-overview.png'})
 assert.deepEqual(errors,[])
 console.log('Production browser workspace smoke passed (desktop and mobile).')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
