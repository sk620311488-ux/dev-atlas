import { setTimeout as sleep } from 'node:timers/promises'

const DEVICE_URL='https://github.com/login/device/code'
const TOKEN_URL='https://github.com/login/oauth/access_token'
const VERIFY_URL='https://github.com/login/device'
import {GITHUB_DEVICE_LIMITS,boundedGithubJson,createGithubSession} from '../src/lib/intelligence/githubAppSession.mjs'
export {GITHUB_DEVICE_LIMITS,boundedGithubJson,createGithubSession,allowsReadOnlyInstallation} from '../src/lib/intelligence/githubAppSession.mjs'
function fail(message){throw new Error(message)}
function validToken(token){return typeof token==='string'&&/^ghu_[A-Za-z0-9_]{10,512}$/.test(token)}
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
