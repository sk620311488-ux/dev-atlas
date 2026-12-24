import {createRememberedGithub} from './rememberedGithub.mjs'
import {discoverOAuthGithub,importOAuthGithub} from '../src/lib/intelligence/oauthGithub.mjs'
import {discoverOAuthBackendProjects} from '../src/lib/intelligence/oauthBackend.mjs'
import {createDesktopOAuth} from './oauthDesktop.mjs'
import { authorizeGithubDevice } from '../mcp-server/githubDeviceAuthorization.mjs'
import { discoverGithubInstallations, discoverInstallationRepositories, importAuthorizedGithubGraph } from '../mcp-server/authorizedGithubImport.mjs'
import { createBackendConnectionDescriptor, readBackendMetadata } from '../src/lib/intelligence/backendConnections.mjs'

const VERIFY_URL='https://github.com/login/device'
const clientPattern=/^[A-Za-z0-9_.-]{6,100}$/
const empty=()=>({phase:'idle',code:null,account:null,installations:[],repositories:[],installationId:null,truncated:false,error:null})
// A controller belongs to exactly one trusted desktop window. Only graph/metadata
// and transient verification codes leave the main process, never GitHub tokens.
export function createConnectionService({
 authorize=authorizeGithubDevice,discover=discoverGithubInstallations,list=discoverInstallationRepositories,
 importGraph=importAuthorizedGithubGraph,readMetadata=readBackendMetadata,openVerification=async()=>{},openOAuthExternal=async()=>{},clock=Date.now,vault=null,chooseFolder=async()=>null,chooseCli=async()=>null,mcpInfo=()=>({cliPath:"",installed:false}),exportGraph=async()=>null,
}={}){
 const oauth=createDesktopOAuth({openExternal:openOAuthExternal})
 const remembered=createRememberedGithub({vault,oauth,clock})
 let oauthGithubController=null
 let state=empty(),operation=null,session=null,sessionUntil=0,epoch=0,busy=false,backendController=null
 const snapshot=()=>structuredClone({...state,busy})
 function disconnect(){
  oauthGithubController?.abort();oauthGithubController=null
  epoch++;operation?.abort();operation=null;session?.disconnect();session=null;sessionUntil=0;busy=false;state=empty()
  return snapshot()
 }
 function checkExpiry(){
  if(session&&clock()>=sessionUntil){disconnect();state={...empty(),phase:'error',error:'Session expired. Connect GitHub again.'}}
 }
 function status(){checkExpiry();return snapshot()}
 function assertReady(){
  checkExpiry()
  if(!session||state.phase!=='connected'||busy)throw new Error('Connect GitHub first and wait for any current request.')
 }
 function start({clientId,consent}={}){
  if(consent!==true||typeof clientId!=='string'||!clientPattern.test(clientId))throw new Error('Enter a GitHub App client ID and consent to read-only authorization.')
  disconnect()
  const current=epoch,controller=new AbortController();operation=controller
  state={...empty(),phase:'authorizing'};busy=true
  void (async()=>{
   let connected
   try{
    connected=await authorize({clientId,explicitConsent:true,signal:controller.signal,onCode:({verificationUrl,userCode,expiresIn})=>{
     if(current===epoch&&verificationUrl===VERIFY_URL)state={...state,phase:'waiting',code:{userCode,expiresIn}}
    }})
    if(current!==epoch){connected.disconnect();return}
    const found=await discover(connected)
    if(current!==epoch){connected.disconnect();return}
    session=connected;sessionUntil=clock()+15*60*1000
    state={...empty(),phase:'connected',account:found.account,installations:found.installations,truncated:found.truncated}
   }catch{
    connected?.disconnect()
    if(current===epoch){state={...empty(),phase:'error',error:'GitHub authorization or installation discovery failed. Check the app registration, consent, permissions and network.'}}
   }finally{if(current===epoch)busy=false}
  })()
  return snapshot()
 }
 async function open(){
  if(state.phase!=='waiting'||!state.code)throw new Error('Start device authorization first.')
  await openVerification(VERIFY_URL)
  return true
 }
 async function repositories({installationId}={}){
  assertReady()
  if(!Number.isSafeInteger(installationId)||!state.installations.some(i=>i.id===installationId))throw new Error('Choose a listed read-only installation.')
  busy=true;const current=epoch
  try{
   const result=await list(session,installationId)
   if(current!==epoch)throw new Error('Connection closed.')
   state={...state,installationId,repositories:result.repositories,truncated:result.truncated,error:null}
   return snapshot()
  }catch{
   if(current===epoch){disconnect();state={...empty(),phase:'error',error:'Repository discovery failed. Reconnect to GitHub.'}}
   throw new Error('Repository discovery failed or authorization expired.')
  }finally{if(current===epoch)busy=false}
 }
 async function graph({repository,branch,consent}={}){
  assertReady()
  if(consent!==true||typeof repository!=='string'||!state.repositories.some(r=>r.name===repository)||typeof branch!=='string'||branch.length>256)
   throw new Error('Choose a listed repository and confirm source import.')
  const current=epoch,installationId=state.installationId
  busy=true
  try{
   const result=await importGraph(session,{installationId,repository,branch,confirmImport:async selection=>current===epoch&&selection.repository===repository,signal:operation.signal})
   if(current!==epoch)throw new Error('Connection closed.')
   return result
  }catch{
   if(current===epoch){disconnect();state={...empty(),phase:'error',error:'Import failed or authorization expired. Reconnect and try again.'}}
   throw new Error('Repository graph import failed, was canceled, or exceeded limits.')
  }finally{if(current===epoch)busy=false}
 }
 async function backend({provider,projectRef,token,consent}={}){
  if(backendController)throw new Error('A backend metadata request is already in progress.')
  if(consent!==true)throw new Error('Explicit consent is required.')
  const descriptor=createBackendConnectionDescriptor({provider,projectRef,enabled:true})
  const controller=new AbortController();backendController=controller
  try {
   const result=await readMetadata(descriptor,{explicitConsent:true,token,signal:controller.signal})
   if(controller.signal.aborted)throw new Error('Connection closed.')
   return result
  }finally{token=null;if(backendController===controller)backendController=null}
 }
 async function oauthGithubRead(options={},mode){
  if(oauthGithubController||options.consent!==true)throw Error('OAuth repository request denied.')
  const controller=new AbortController();oauthGithubController=controller
  try{return mode==='discover'?await discoverOAuthGithub({token:options.token,signal:controller.signal}):await importOAuthGithub({token:options.token,repository:options.repository,installationId:options.installationId,branch:options.branch,consent:true,signal:controller.signal})}
  finally{if(oauthGithubController===controller)oauthGithubController=null}
 }
 async function backendProjects({provider,token,consent}={}){
  if(consent!==true||backendController)throw Error('Project discovery is unavailable.')
  const controller=new AbortController();backendController=controller
  try{return await discoverOAuthBackendProjects({provider,token,signal:controller.signal})}
  finally{token=null;if(backendController===controller)backendController=null}
 }
 function cancelBackend(){backendController?.abort();backendController=null;return true}
 function close(){disconnect();cancelBackend();remembered.cancel();oauth.cancel()}
 return Object.freeze({status,start,open,repositories,graph,disconnect,backend,backendProjects,cancelBackend,oauthGithubDiscover:options=>oauthGithubRead(options,'discover'),oauthGithubImport:options=>oauthGithubRead(options,'import'),oauthConfig:oauth.config,oauthAuthorize:({provider,consent}={})=>oauth.authorize({provider,consent}),oauthCancel:oauth.cancel,rememberAvailable:remembered.available,rememberResume:remembered.resume,rememberAuthorize:remembered.authorize,rememberImport:remembered.build,rememberForget:remembered.forget,rememberCancel:remembered.cancel,graphList:()=>vault?.graphList()??[],graphSave:data=>vault?.graphSave(data),graphLoad:({id}={})=>vault?.graphLoad(id),graphDelete:({id}={})=>vault?.graphDelete(id),chooseFolder,chooseCli,mcpInfo,exportGraph,close})
}
