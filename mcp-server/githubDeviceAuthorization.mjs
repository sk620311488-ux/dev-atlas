import { setTimeout as sleep } from 'node:timers/promises'

const DEVICE_URL='https://github.com/login/device/code'
const TOKEN_URL='https://github.com/login/oauth/access_token'
const VERIFY_URL='https://github.com/login/device'
const API='https://api.github.com'
export const GITHUB_DEVICE_LIMITS=Object.freeze({sessionMs:15*60*1000,responseBytes:8*1024*1024,installations:100,repositories:200})
function fail(message){throw new Error(message)}
function validToken(token){return typeof token==='string'&&/^ghu_[A-Za-z0-9_]{10,512}$/.test(token)}
export async function boundedGithubJson(fetcher,url,options={},maxBytes=GITHUB_DEVICE_LIMITS.responseBytes){
 let response
 try{response=await fetcher(url,{...options,redirect:'error',cache:'no-store',signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})}
 catch{fail('GitHub request failed, timed out, was canceled, or redirected.')}
 if(!response.ok){
  await response.body?.cancel().catch(()=>{})
  if(response.status===401)fail('GitHub authorization expired or was revoked.')
  if(response.status===403||response.status===429)fail('GitHub denied access or rate-limited this request.')
  if(response.status===404)fail('GitHub resource not found or not authorized.')
  fail('GitHub request failed (HTTP '+response.status+').')
 }
 if(!response.body)fail('GitHub returned no response body.')
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let bytes=0,text=''
 try{
  while(true){
   const {value,done}=await reader.read();if(done)break
   bytes+=value.byteLength
   if(bytes>maxBytes){await reader.cancel();fail('GitHub response exceeded the configured limit.')}
   text+=decoder.decode(value,{stream:true})
  }
  text+=decoder.decode()
  return JSON.parse(text)
 }catch{fail('GitHub response was invalid, incomplete, or exceeded the configured limit.')}
 finally{reader.releaseLock()}
}
function post(fetcher,url,body,signal){
 return boundedGithubJson(fetcher,url,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body),signal},64*1024)
}
export async function authorizeGithubDevice({clientId,explicitConsent=false,onCode,signal,fetcher=globalThis.fetch,wait=sleep,clock=Date.now}={}){
 if(explicitConsent!==true)fail('Explicit GitHub authorization consent is required.')
 if(typeof clientId!=='string'||!/^[A-Za-z0-9_.-]{6,100}$/.test(clientId)||typeof onCode!=='function')fail('A GitHub App client ID and local verification display are required.')
 if(signal?.aborted)fail('GitHub authorization canceled.')
 const device=await post(fetcher,DEVICE_URL,{client_id:clientId,scope:'offline_access'},signal)
 if(!device||typeof device.device_code!=='string'||!/^[A-Za-z0-9_-]{8,512}$/.test(device.device_code)||typeof device.user_code!=='string'||!/^[A-Z0-9-]{4,30}$/.test(device.user_code)||device.verification_uri!==VERIFY_URL||!Number.isInteger(device.expires_in)||device.expires_in<1||device.expires_in>900||!Number.isInteger(device.interval)||device.interval<1||device.interval>60)fail('GitHub returned an invalid device authorization response.')
 const deadline=clock()+device.expires_in*1000
 await onCode({verificationUrl:VERIFY_URL,userCode:device.user_code,expiresIn:device.expires_in})
 let interval=device.interval
 while(clock()<deadline){
  if(signal?.aborted)fail('GitHub authorization canceled.')
  if(clock()+interval*1000>=deadline)break
  try{await wait(interval*1000,undefined,{signal})}catch{fail('GitHub authorization canceled.')}
  if(signal?.aborted||clock()>=deadline)break
  const result=await post(fetcher,TOKEN_URL,{client_id:clientId,device_code:device.device_code,grant_type:'urn:ietf:params:oauth:grant-type:device_code'},signal)
  if(result?.error==='authorization_pending')continue
  if(result?.error==='slow_down'){interval+=5;continue}
  if(result?.error==='access_denied')fail('GitHub authorization declined.')
  if(result?.error==='expired_token')break
  if(result?.error)fail('GitHub device authorization failed. Check the app registration and try again.')
  if(!validToken(result?.access_token)||String(result.token_type).toLowerCase()!=='bearer'||!Number.isInteger(result.expires_in)||result.expires_in<1||!['','offline_access',undefined].includes(result.scope))fail('Expected an expiring GitHub App user access token; broad OAuth or persistent tokens are not supported.')
  // Refresh tokens are neither retained nor returned. Only the closure receives the user token.
  return createGithubSession(result.access_token,{fetcher,signal,clock,expiresAt:clock()+Math.min(result.expires_in*1000,GITHUB_DEVICE_LIMITS.sessionMs)})
 }
 fail('GitHub device authorization expired or canceled.')
}
export function createGithubSession(token,{fetcher=globalThis.fetch,signal,clock=Date.now,expiresAt=Date.now()+GITHUB_DEVICE_LIMITS.sessionMs}={}){
 if(!validToken(token))fail('Expected GitHub App user access token.')
 let credential=token
 token=null
 let requests=0
 const allowedPath=/^\/(?:user(?:\/installations(?:\/\d+\/repositories)?)?|repos\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/(?:branches\/[^/?#]+|git\/(?:trees|blobs)\/[a-f0-9]{40}))$/
 async function get(path,query={},maxBytes){
  if(!credential||signal?.aborted||clock()>=expiresAt)fail('GitHub session is closed, canceled or expired.')
  if(!allowedPath.test(path)||path.includes('/../')||path.includes('/./'))fail('Unsupported GitHub API endpoint.')
  if(++requests>250)fail('GitHub session reached the request limit.')
  const url=new URL(API+path)
  for(const [name,value] of Object.entries(query)){
   if(!['per_page','page','recursive'].includes(name)||!Number.isInteger(value)||value<1||value>100)fail('Unsupported GitHub API query.')
   url.searchParams.set(name,String(value))
  }
  try{return await boundedGithubJson(fetcher,url.href,{method:'GET',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+credential,'X-GitHub-Api-Version':'2022-11-28'},signal},maxBytes)}
  catch(error){if(/expired|revoked/.test(error.message))credential=null;throw error}
 }
 return Object.freeze({get,disconnect(){credential=null}})
}
export function allowsReadOnlyInstallation(installation){
 const permissions=installation?.permissions
 return Number.isSafeInteger(installation?.id)&&installation.id>0&&!installation.suspended_at&&permissions&&typeof permissions==='object'&&!Array.isArray(permissions)&&permissions.contents==='read'&&permissions.metadata==='read'&&Object.keys(permissions).every(key=>['contents','metadata'].includes(key)&&permissions[key]==='read')
}
