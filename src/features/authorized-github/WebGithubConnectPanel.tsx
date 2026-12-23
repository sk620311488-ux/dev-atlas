import {useEffect,useRef,useState} from 'react'
import {discoverWebGithubRepositories,importWebGithubGraph} from '../../lib/intelligence/webConnections.mjs'
import type {WebGithubDiscovery} from '../../lib/intelligence/webConnections.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import {RepositoryPicker} from './RepositoryPicker'

export function WebGithubConnectPanel({onGraph,onResetGraph}:{onGraph:(graph:AuthorizedGithubGraph)=>void;onResetGraph:()=>void}){
 const [session,setSession]=useState<WebGithubDiscovery|null>(null)
 const [repository,setRepository]=useState(''),[branch,setBranch]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),sessionToken=useRef<string|null>(null),request=useRef<AbortController|null>(null)
 useEffect(()=>()=>{request.current?.abort();sessionToken.current=null},[])
 function disconnect(){
  request.current?.abort();request.current=null;sessionToken.current=null;setSession(null);setRepository('');setBranch('');setBusy(false);setConsent(false);setMessage('Disconnected. Session credentials discarded.');onResetGraph()
  if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false)
 }
 async function connect(){
  if(busy||!consent||!tokenInput.current?.value)return
  const token=tokenInput.current.value
  tokenInput.current.value='';setTokenPresent(false)
  const controller=new AbortController();request.current=controller
  setBusy(true);setMessage('Verifying GitHub account and listing accessible repositories…')
  try{
   const result=await discoverWebGithubRepositories({token,consent:true,signal:controller.signal})
   if(controller.signal.aborted)return
   sessionToken.current=token;setSession(result);setMessage('Account verified. Select a repository to import its source.')
  }catch(error){if(!controller.signal.aborted){sessionToken.current=null;setMessage(error instanceof Error?error.message:'GitHub connection failed.')}}
  finally{if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 async function importRepo(){
  const token=sessionToken.current
  if(busy||!consent||!token||!session?.repositories.some(r=>r.name===repository))return
  const controller=new AbortController();request.current=controller
  setBusy(true);setMessage('Reading the selected commit and building its graph…');onResetGraph()
  try{
   const {account,graph}=await importWebGithubGraph({repository,branch:branch.trim(),token,consent:true,signal:controller.signal})
   if(controller.signal.aborted)return
   if(account!==session.account)throw new Error('GitHub account changed; disconnect and authorize again.')
   onGraph(graph);setMessage('Repository graph ready. Choose another repository or disconnect.')
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'GitHub import failed.')}
  finally{if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 return <div className="full-stack-pane connection-panel" aria-label="GitHub web connection">
  {!session?<><h3>1. Authorize GitHub</h3>
  <p>Use a short-lived fine-grained access token with read-only Contents and Metadata permissions for the repositories you choose. Never enter your password or a classic token.</p>
  <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token ↗</a>
  <label className="full-stack-search">Fine-grained GitHub access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} disabled={busy} type="password" autoComplete="off" maxLength={300} placeholder="github_pat_…"/></label>
  <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize read-only discovery of repositories available to this token. Source is not downloaded yet.</label>
  <button className="primary-button" disabled={busy||!consent||!tokenPresent} onClick={()=>void connect()}>{busy?'Authorizing…':'Authorize & list repositories'}</button></>:<>
  <p className="connection-connected">Connected as {session.account}</p>
  <h3>2. Select a repository</h3>
  {session.truncated&&<p role="status">Showing a bounded discovery list (up to 500 repositories).</p>}
  {session.repositories.length?<RepositoryPicker repositories={session.repositories} value={repository} disabled={busy} onChange={r=>{setRepository(r?.name??'');setBranch(r?.branch??'');setConsent(false);onResetGraph()}}/>:<p>No repositories available to this token. Check repository access and approved permissions.</p>}
  {repository&&<><label className="full-stack-search">Branch<input disabled={busy} value={branch} onChange={e=>{setBranch(e.target.value);setConsent(false);onResetGraph()}} placeholder="Default branch" maxLength={256} autoComplete="off"/></label>
  <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Read supported source from this repository and build its local graph.</label>
  <button className="primary-button" disabled={busy||!consent} onClick={()=>void importRepo()}>{busy?'Building graph…':'Build repository graph'}</button></>}
  </>}
  {(busy||session)&&<button className="secondary-button" onClick={disconnect}>{busy?'Cancel & disconnect':'Disconnect GitHub'}</button>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  <p>Requests go directly to GitHub. The token is held only in memory until disconnect or leaving this screen. Desktop also supports registered GitHub App device authorization.</p>
 </div>
}
