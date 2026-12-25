// Browser account-auth tests using a fake Auth API; never use real passwords or accounts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import {startLocalWeb} from '../cli/localWeb.mjs'

const site = 'https://skdevforge.github.io/dev-atlas/'
const auth = 'https://xakzdffhoysjycqjzmrz.supabase.co/auth/v1'
const local = await startLocalWeb({root:'dist',port:0})
const localOrigin = 'http://127.0.0.1:'+local.address().port
const headers = {'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,x-client-info,x-supabase-api-version'}
const user = {id:'84a7b79d-ad2c-4b6e-8c91-bd78f005cded',email:'dev@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-12-01T00:00:00Z',email_confirmed_at:'2026-12-01T00:00:00Z'}
const jwt = () => [Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url'),'fake-signature'].join('.')
const session = () => ({access_token:jwt(),refresh_token:'fake-devatlas-session-refresh',expires_in:3600,token_type:'bearer',user,provider_token:'fake-provider-access-token',provider_refresh_token:'fake-provider-refresh-token'})
let browser
try {
  browser = await chromium.launch({headless:true,...(process.env.DEVATLAS_CHROMIUM_PATH?{executablePath:process.env.DEVATLAS_CHROMIUM_PATH}:{})})
  const context = await browser.newContext({viewport:{width:1440,height:940}})
  await context.route(site+'**', async route=>{
    const u=new URL(route.request().url())
    const response=await fetch(localOrigin+(u.pathname.slice('/dev-atlas'.length)||'/'))
    await route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'text/plain',body:Buffer.from(await response.arrayBuffer())})
  })
  const seen=[];let oauthChallenge='', oauthRedirect='', oauthProvider='', providerEnabled=true, recoveryChallenge=''
  await context.route(auth+'/**',async route=>{
    const req=route.request(),u=new URL(req.url()),path=u.pathname.split('/auth/v1')[1]
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
    seen.push([req.method(),path,u.searchParams.get('grant_type')])
    if(path==='/settings')return route.fulfill({json:{external:{google:true,github:providerEnabled,email:true},disable_signup:false},headers})
    if(path==='/authorize'){
      oauthChallenge=u.searchParams.get('code_challenge');oauthRedirect=u.searchParams.get('redirect_to');oauthProvider=u.searchParams.get('provider')
      assert.equal(u.searchParams.get('code_challenge_method'),'s256')
      assert.equal(new URL(oauthRedirect).origin,new URL(site).origin)
      assert.equal(new URL(oauthRedirect).pathname,'/dev-atlas/')
      assert.equal(u.searchParams.get('scopes'),oauthProvider==='google'?'openid email profile':'user:email')
      const cb=new URL(oauthRedirect);cb.searchParams.set('code','fake-oauth-code')
      return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script>location.replace('+JSON.stringify(cb.href)+')</script>'})
    }
    if(path==='/token'){
      const grant=u.searchParams.get('grant_type'),body=req.postDataJSON()
      if(grant==='password'){
        assert.equal(body.email,user.email)
        if(body.password==='wrong-password')return route.fulfill({status:400,json:{error_code:'invalid_credentials',msg:'Invalid login credentials'},headers})
        assert.equal(body.password,'test-password-123')
      } else if(grant==='pkce'){
        const isRecovery=body.auth_code==='fake-recovery-code'
        assert.equal(body.auth_code,isRecovery?'fake-recovery-code':'fake-oauth-code')
        assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),isRecovery?recoveryChallenge:oauthChallenge)
      } else assert.equal(grant,'refresh_token')
      return route.fulfill({json:session(),headers})
    }
    if(path==='/signup') {
      assert.equal(req.postDataJSON().email,user.email)
      assert.match(req.postDataJSON().code_challenge,/^[A-Za-z0-9_-]{43}$/)
      return route.fulfill({json:{...user,email_confirmed_at:undefined},headers})
    }
    if(path==='/recover'){
      const body=req.postDataJSON()
      assert.equal(body.email,user.email)
      recoveryChallenge=body.code_challenge
      oauthRedirect=u.searchParams.get('redirect_to')
      return route.fulfill({json:{},headers})
    }
    if(path==='/user') {
      if(req.method()==='PUT')assert.equal(req.postDataJSON().password,'new-password-123')
      return route.fulfill({json:user,headers})
    }
    if(path==='/logout')return route.fulfill({status:204,headers})
    throw new Error('Unexpected auth endpoint '+path)
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  const account=()=>page.getByRole('dialog',{name:/DevAtlas|account|password/})
  const button=name=>account().getByRole('button',{name,exact:true})
  const expectAccount=()=>account().getByText('Signed in on this browser').waitFor()
  const open=async()=>{await page.getByRole('button',{name:'Sign in',exact:true}).click();await account().waitFor()}
  const signout=async()=>{await button('Sign out').click();await account().getByText('Signed out of this browser.').waitFor()}
  const close=()=>button('Close account').click()
  await mkdir('test-artifacts',{recursive:true})
  await page.goto(site)
  await open()
  await account().getByLabel('Email address').fill(user.email)
  await account().getByLabel('Password',{exact:true}).fill('wrong-password')
  await button('Sign in').click()
  await account().getByText('Email or password is incorrect.',{exact:true}).waitFor().catch(async e=>{console.error('Account error test:',await account().innerText(),seen,errors);throw e})
  await account().getByLabel('Password',{exact:true}).fill('test-password-123')
  await button('Sign in').click();await expectAccount()
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('fake-provider-access-token')),false)
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('fake-provider-refresh-token')),false)
  await button('Continue to workspace').click()
  await page.getByRole('button',{name:'Account',exact:true}).waitFor()
  await page.getByRole('button',{name:/Explore a repository/}).click()
  const file=(name,source)=>({name,mimeType:'text/javascript',buffer:Buffer.from(source)})
  await page.locator('.repository-file-input').setInputFiles([file('signedin.js',"import './helper.js'"),file('helper.js','export const ready=true')])
  await page.getByText(/1 verified dependency edges are now indexed/).waitFor()
  assert.equal(await page.getByRole('dialog',{name:'Build your graph'}).count(),0)
  await page.reload()
  await page.getByRole('button',{name:'Account',exact:true}).click();await expectAccount()
  await signout()
  await button('Create an account').click()
  await account().getByLabel('Email address').fill(user.email)
  await account().getByLabel('Password',{exact:true}).fill('test-password-123')
  await button('Create account').click()
  await account().getByText(/check your inbox and confirm it/).waitFor()
  await button('Back to sign in').click()
  await button('Forgot password?').click()
  await account().getByLabel('Email address').fill(user.email)
  await button('Send reset link').click()
  await account().getByText(/password reset link will arrive/).waitFor()
  const recovery=new URL(oauthRedirect);recovery.searchParams.set('code','fake-recovery-code')
  await page.goto(recovery.href)
  await account().getByRole('heading',{name:'Set a new password'}).waitFor()
  await account().getByLabel('New password').fill('new-password-123')
  await button('Update password').click()
  await expectAccount();await account().getByText('Password updated successfully.').waitFor()
  await signout();await close()
  for(const provider of ['Google','GitHub']){
    await open()
    await button('Sign in with '+provider).click()
    await expectAccount()
    assert.equal(oauthProvider,provider.toLowerCase())
    assert.equal(new URL(page.url()).searchParams.has('code'),false)
    await signout();await close()
  }
  providerEnabled=false
  await page.goto(site)
  await open()
  await account().getByText(/GitHub sign-in is awaiting provider configuration/).waitFor()
  assert.ok(await button('Sign in with GitHub').isDisabled())
  await page.screenshot({path:'test-artifacts/account-desktop.png'})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'test-artifacts/account-mobile.png'})
  assert.ok(await account().evaluate(el=>el.scrollWidth<=el.clientWidth+2))
  await button('Continue without an account').click()
  await page.getByRole('heading',{name:'Your workspace'}).waitFor()
  // A first guest graph attempt must prompt, cancellation must not analyze,
  // and continuing as guest resumes the original file selection.
  await page.getByRole('button',{name:/Explore a repository/}).click()
  const guestGraph=()=>page.getByRole('dialog',{name:'Build your graph'})
  const previous=await page.evaluate(()=>localStorage.getItem('dev-atlas.repository-relationships.v1'))
  await page.locator('.repository-file-input').setInputFiles([file('guest.js',"import './lib.js'"),file('lib.js','export const ok=true')])
  await guestGraph().waitFor()
  await page.screenshot({path:'test-artifacts/graph-choice-mobile.png'})
  assert.equal(await page.evaluate(()=>localStorage.getItem('dev-atlas.repository-relationships.v1')),previous)
  await guestGraph().getByRole('button',{name:'Cancel graph creation'}).click()
  assert.equal(await page.evaluate(()=>localStorage.getItem('dev-atlas.repository-relationships.v1')),previous)
  await page.locator('.repository-file-input').setInputFiles([file('guest.js',"import './lib.js'"),file('lib.js','export const ok=true')])
  await guestGraph().getByRole('button',{name:'Continue as guest'}).click()
  await page.getByText(/1 verified dependency edges are now indexed/).waitFor()
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('devatlas.graph-guest.v1')),'yes')
  await page.locator('.repository-file-input').setInputFiles([file('another.js',"import './lib.js'"),file('lib.js','export const ok=true')])
  await page.getByText(/1 verified dependency edges are now indexed/).waitFor()
  assert.equal(await guestGraph().count(),0)
  // A new tab can choose sign-in at a graph prompt. Social login round-trips
  // only the graph tool destination, never raw selected files.
  const graphPage=await context.newPage()
  graphPage.setDefaultTimeout(12000)
  graphPage.on('pageerror',e=>errors.push(e.message))
  await graphPage.goto(site+'#workspace')
  await graphPage.getByRole('button',{name:/Trace application layers/}).click()
  const fullInput=graphPage.locator('.full-stack-atlas input[type=file][accept]')
  const fullFiles=[file('client.ts',"export async function load(){ return fetch('/api/users') }"),file('routes.ts',"app.get('/api/users', getUsers)\nfunction getUsers(req,res){ res.json([]) }")]
  await fullInput.setInputFiles(fullFiles)
  await graphPage.getByRole('dialog',{name:'Build your graph'}).getByRole('button',{name:'Sign in to DevAtlas'}).click()
  await graphPage.getByRole('dialog',{name:'Sign in to DevAtlas'}).getByRole('button',{name:'Sign in with Google'}).click()
  await graphPage.getByRole('dialog',{name:'Your account'}).getByRole('button',{name:'Continue to graph'}).click()
  await graphPage.getByRole('heading',{name:'Trace your application layers.'}).waitFor()
  assert.equal(await graphPage.evaluate(()=>sessionStorage.getItem('devatlas.graph-signin-return.v1')),null)
  await fullInput.setInputFiles(fullFiles)
  await graphPage.getByText(/Analysis finished/).waitFor()
  assert.equal(await graphPage.getByRole('dialog',{name:'Build your graph'}).count(),0)
  await graphPage.close()
  assert.deepEqual(errors,[])
  assert.ok(seen.some(([method,path])=>method==='PUT'&&path==='/user'))
  console.log('Account UI: email sign-in/error, signup, PKCE recovery, Google/GitHub PKCE, restored session, sign-out, disabled provider, guest graph choice/cancellation/resume, signed-in bypass, OAuth return to graph tool, and mobile verified.')
}finally{await browser?.close();await new Promise(resolve=>local.close(resolve))}
