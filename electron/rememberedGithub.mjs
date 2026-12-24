import {discoverOAuthGithub,importOAuthGithub} from '../src/lib/intelligence/oauthGithub.mjs'
import {refreshRememberedGithub} from '../src/lib/intelligence/oauthProtocol.mjs'
// All access and refresh credentials remain in the main process.
export function createRememberedGithub({vault,oauth,discover=discoverOAuthGithub,importGraph=importOAuthGithub,refresh=refreshRememberedGithub,clock=Date.now}){
 let grant=null,active=null,pending=null,forgetting=false
 const available=()=>Boolean(vault?.available())
 function cancel(){active?.abort();oauth.cancel();return true}
 async function forget(){forgetting=true;try{cancel();await pending?.catch(()=>{});grant=null;if(vault)await vault.sessionForget();return true}finally{forgetting=false}}
 function record(data){return {version:1,accessToken:data.accessToken,accessUntil:clock()+data.expiresIn*1000,refreshToken:data.refreshToken,refreshUntil:clock()+(data.refreshExpiresIn??0)*1000}}
 async function exclusive(task){if(active||forgetting)throw Error('A GitHub request is already running.');const controller=new AbortController();active=controller;const operation=Promise.resolve().then(()=>task(controller.signal));pending=operation;try{return await operation}finally{if(active===controller){active=null;pending=null}}}
 function assertActive(signal){if(signal.aborted)throw Error('Request canceled.')}
 async function getGrant(signal){
  if(!grant&&available())grant=await vault.sessionLoad()
  assertActive(signal)
  if(!grant)return null
  if(grant.accessUntil>clock()+30000)return grant
  if(!grant.refreshToken||grant.refreshUntil<=clock()){grant=null;if(vault)await vault.sessionForget();return null}
  try{
   // Complete provider rotation before honoring navigation cancellation.
   const data=await refresh(grant.refreshToken,{}),next=record(data)
   await vault.sessionSave(next);grant=next;assertActive(signal);return grant
  }catch(error){if(error.status===403&&!signal.aborted){grant=null;await vault.sessionForget();return null}throw error}
 }
 async function discoverCurrent(signal){
  const current=await getGrant(signal)
  if(!current)return null
  const discovery=await discover({token:current.accessToken,signal})
  assertActive(signal)
  return {discovery,remembered:Boolean(current.refreshToken),expiresAt:current.accessUntil}
 }
 async function resume(){return exclusive(discoverCurrent)}
 async function authorize({remember=false,consent}={}){
  if(consent!==true||typeof remember!=='boolean')throw Error('Explicit authorization required.')
  if(remember&&!available())throw Error('Windows secure storage unavailable.')
  return exclusive(async signal=>{
   const data=await oauth.authorize({provider:'github',consent:true,remember})
   assertActive(signal)
   // Validate read-only installations before saving the grant.
   const discovery=await discover({token:data.accessToken,signal})
   assertActive(signal)
   const next=record(data)
   if(remember&&next.refreshToken){await vault.sessionSave(next);assertActive(signal)}
   else if(vault)await vault.sessionForget()
   grant=next
   return {discovery,remembered:Boolean(next.refreshToken),expiresAt:next.accessUntil}
  })
 }
 async function build({repository,branch,installationId,consent}={}){
  if(consent!==true)throw Error('Source import requires consent.')
  return exclusive(async signal=>{
   const current=await getGrant(signal)
   if(!current)throw Error('Reconnect GitHub to import.')
   // Import verifies current installation permissions again, not stale discovery.
   const graph=await importGraph({token:current.accessToken,repository,branch,installationId,consent:true,signal})
   assertActive(signal);return graph
  })
 }
 return Object.freeze({available,resume,authorize,build,forget,cancel})
}
