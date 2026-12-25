import {useGraphGate} from '../account/GraphAccountGate'
import {getDesktopConnections} from '../../lib/desktopConnections'
import {ProviderOAuthButton} from '../connections/ProviderOAuthButton'
import {discoverOAuthGithub,importOAuthGithub} from '../../lib/intelligence/oauthGithub.mjs'
import type {OAuthGithubDiscovery} from '../../lib/intelligence/oauthGithub.mjs'
import type {OAuthGrant} from '../../lib/intelligence/oauthProtocol.mjs'
import {useEffect,useRef,useState} from 'react'
import {discoverWebGithubRepositories,importWebGithubGraph} from '../../lib/intelligence/webConnections.mjs'
import type {WebGithubDiscovery} from '../../lib/intelligence/webConnections.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import {RepositoryPicker} from './RepositoryPicker'

export function WebGithubConnectPanel({onGraph,onResetGraph}:{onGraph:(graph:AuthorizedGithubGraph)=>void;onResetGraph:()=>void}){
 const gate=useGraphGate()
 const bridge=getDesktopConnections()
 const [session,setSession]=useState<WebGithubDiscovery|OAuthGithubDiscovery|null>(null)
 const [repository,setRepository]=useState(''),[branch,setBranch]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false),[advanced,setAdvanced]=useState(false),[oauthPending,setOAuthPending]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),sessionToken=useRef<string|null>(null),expiry=useRef(0),request=useRef<AbortController|null>(null)
 useEffect(()=>()=>{request.current?.abort();sessionToken.current=null;void bridge?.githubDisconnect().catch(()=>{})},[bridge])
 function disconnect(){
  request.current?.abort();request.current=null;void bridge?.githubDisconnect().catch(()=>{});sessionToken.current=null;expiry.current=0;setSession(null);setRepository('');setBranch('');setBusy(false);setConsent(false);setMessage('Disconnected. Session credentials discarded.');onResetGraph()
  if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false)
 }
 async function connect(){
  if(oauthPending||busy||!consent||!tokenInput.current?.value)return
  const token=tokenInput.current.value
  tokenInput.current.value='';setTokenPresent(false)
  const controller=new AbortController();request.current=controller
  setBusy(true);setMessage('Verifying GitHub account and listing accessible repositories…')
  try{
   const result=await discoverWebGithubRepositories({token,consent:true,signal:controller.signal})
   if(controller.signal.aborted)return
   sessionToken.current=token;expiry.current=Date.now()+15*60*1000;setSession(result);setMessage('Account verified. Select a repository to import its source.')
  }catch(error){if(!controller.signal.aborted){sessionToken.current=null;setMessage(error instanceof Error?error.message:'GitHub connection failed.')}}
  finally{if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 async function connectOAuth(grant:OAuthGrant,signal:AbortSignal){
  const controller=new AbortController();request.current=controller
  const cancelDiscovery=()=>{controller.abort();void bridge?.githubDisconnect().catch(()=>{});setBusy(false);request.current=null}
  signal.addEventListener('abort',cancelDiscovery,{once:true})
  if(signal.aborted){cancelDiscovery();return}
  setBusy(true);setMessage('Discovering repositories from eligible read-only GitHub App installations…')
  try{
   const result=bridge?await bridge.oauthGithubDiscover({token:grant.accessToken,consent:true}):await discoverOAuthGithub({token:grant.accessToken,signal:controller.signal})
   if(controller.signal.aborted)return
   sessionToken.current=grant.accessToken;expiry.current=Date.now()+grant.expiresIn*1000;setSession(result)
   setMessage(result.repositories.length?'Account authorized. Select a repository.':'Account authorized, but no eligible repositories. Install DevAtlas GitHub App on the repository first.')
  }catch{if(!controller.signal.aborted)setMessage('GitHub App discovery failed. Check the installation and read-only Contents/Metadata permissions.')}
  finally{signal.removeEventListener('abort',cancelDiscovery);if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 async function importRepo(){
  const token=sessionToken.current
  if(busy||!consent||!token||!session?.repositories.some(r=>r.name===repository))return
  if(Date.now()>=expiry.current){disconnect();setMessage('Authorization expired. Connect again.');return}
  const controller=new AbortController();request.current=controller
  setBusy(true);setMessage('Reading the selected commit and building its graph…');onResetGraph()
  try{
   let graph:AuthorizedGithubGraph
   const selected=session.repositories.find(r=>r.name===repository)!
   if('installationId' in selected&&typeof selected.installationId==='number')graph=bridge?await bridge.oauthGithubImport({token,installationId:selected.installationId,repository,branch:branch.trim(),consent:true}):await importOAuthGithub({token,installationId:selected.installationId,repository,branch:branch.trim(),consent:true,signal:controller.signal})
   else{
    const result=await importWebGithubGraph({repository,branch:branch.trim(),token,consent:true,signal:controller.signal})
    if(result.account!==session.account)throw new Error('GitHub account changed; disconnect and authorize again.')
    graph=result.graph
   }
   if(controller.signal.aborted)return
   onGraph(graph);setMessage('Repository graph ready. Choose another repository or disconnect.')
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'GitHub import failed.')}
  finally{if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 return <div className="full-stack-pane connection-panel" aria-label="GitHub web connection">
  {!session?<><h3>1. Authorize GitHub</h3>
  <ProviderOAuthButton provider="github" disabled={busy} onPending={setOAuthPending} onGrant={connectOAuth}/>
  <a href="https://github.com/settings/installations" target="_blank" rel="noopener noreferrer">Manage GitHub App repository access ↗</a>
  <details className="oauth-advanced" open={advanced} onToggle={e=>setAdvanced(e.currentTarget.open)}><summary>Advanced: connect using an access token</summary>
  <div className="oauth-advanced-fields"><p>Use a short-lived fine-grained access token with read-only Contents and Metadata permissions for the repositories you choose. Never enter your password or a classic token.</p>
  <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token ↗</a>
  <label className="full-stack-search">Fine-grained GitHub access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} disabled={busy||oauthPending} type="password" autoComplete="off" maxLength={300} placeholder="github_pat_…"/></label>
  <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize read-only discovery of repositories available to this token. Source is not downloaded yet.</label>
  <button className="primary-button" disabled={busy||oauthPending||!consent||!tokenPresent} onClick={()=>gate('Connections',()=>void connect())}>{busy?'Authorizing…':'Authorize & list repositories'}</button></div></details></>:<>
  <p className="connection-connected">Connected as {session.account}</p>
  <h3>2. Select a repository</h3>
  {session.truncated&&<p role="status">Showing a bounded discovery list (up to 500 repositories).</p>}
  {session.repositories.length?<RepositoryPicker repositories={session.repositories} value={repository} disabled={busy} onChange={r=>{setRepository(r?.name??'');setBranch(r?.branch??'');setConsent(false);onResetGraph()}}/>:<p>No eligible repositories. Check your app installation or token's repository access and approved permissions.</p>}
  {repository&&<><label className="full-stack-search">Branch<input disabled={busy} value={branch} onChange={e=>{setBranch(e.target.value);setConsent(false);onResetGraph()}} placeholder="Default branch" maxLength={256} autoComplete="off"/></label>
  <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Read supported source from this repository and build its local graph.</label>
  <button className="primary-button" disabled={busy||!consent} onClick={()=>gate('Connections',()=>void importRepo())}>{busy?'Building graph…':'Build repository graph'}</button></>}
  </>}
  {(busy||session)&&<button className="secondary-button" onClick={disconnect}>{busy?'Cancel & disconnect':'Disconnect GitHub'}</button>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  <p>Source requests go directly to GitHub. Account authorization uses a secure code exchange; access tokens exist only in this session. Disconnect or leave this screen to discard them.</p>
 </div>
}
