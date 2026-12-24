import {useEffect,useRef,useState} from 'react'
import {getDesktopConnections} from '../../lib/desktopConnections'
import type {RememberedGithubState} from '../../lib/desktopConnections'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import {RepositoryPicker} from './RepositoryPicker'
export function DesktopRememberedGithubPanel({onGraph,onResetGraph}:{onGraph:(graph:AuthorizedGithubGraph)=>void;onResetGraph:()=>void}){
 const bridge=getDesktopConnections()!
 const [session,setSession]=useState<RememberedGithubState|null>(null),[busy,setBusy]=useState(true),[available,setAvailable]=useState(false)
 const [installUrl,setInstallUrl]=useState(''),[configured,setConfigured]=useState(false)
 const [remember,setRemember]=useState(true),[consent,setConsent]=useState(false),[repo,setRepo]=useState(''),[branch,setBranch]=useState(''),[message,setMessage]=useState('')
 const generation=useRef(0)
 async function resume(){const current=++generation.current;setBusy(true);setMessage('Checking saved authorization…');try{const result=await bridge.rememberResume();if(current===generation.current){setSession(result);setMessage(result?'GitHub authorized. Select a repository.':'Connect GitHub to continue.')}}catch{if(current===generation.current)setMessage('Saved authorization could not be restored. Retry or connect again.')}finally{if(current===generation.current)setBusy(false)}}
 useEffect(()=>{let alive=true;void bridge.rememberAvailable().then(value=>{if(alive){setAvailable(value);if(!value)setRemember(false)}}).catch(()=>{});void bridge.oauthConfig().then(config=>{if(alive){setConfigured(Boolean(config.github));setInstallUrl(config.github?.installUrl??'')}}).catch(()=>{});void resume();return()=>{alive=false;generation.current++;void bridge.rememberCancel().catch(()=>{})}},[bridge])
 async function authorize(){const current=++generation.current;setBusy(true);setMessage('Complete authorization in your system browser.');try{const result=await bridge.rememberAuthorize({remember:available&&remember,consent:true});if(current===generation.current){setSession(result);setMessage(result.remembered?'Saved securely for this Windows profile.':'Connected for this session. Persistent authorization was not available.')}}catch{if(current===generation.current)setMessage('Authorization canceled or failed. Check setup and network.')}finally{if(current===generation.current)setBusy(false)}}
 async function disconnect(){const current=++generation.current;setBusy(true);try{await bridge.rememberForget();if(current===generation.current){setSession(null);setRepo('');setBranch('');setConsent(false);setMessage('Signed out and remembered authorization removed. Saved graphs stay on this device.')}}catch{if(current===generation.current)setMessage('Could not remove the saved authorization. Retry sign-out.')}finally{if(current===generation.current)setBusy(false)}}
 async function build(){
  const selected=session?.discovery.repositories.find(r=>r.name===repo);if(!selected||!consent||busy)return
  const current=++generation.current;setBusy(true);setMessage('Reading selected repository and building its graph…');onResetGraph()
  try{const graph=await bridge.rememberImport({repository:repo,branch:branch.trim(),installationId:selected.installationId,consent:true});if(current===generation.current){onGraph(graph);setMessage('Graph built.')}}catch{if(current===generation.current)setMessage('Import failed. Your GitHub permission or session may have expired; retry or reconnect.')}finally{if(current===generation.current){setBusy(false);setConsent(false)}}
 }
 function cancel(){generation.current++;void bridge.rememberCancel().catch(()=>{});setBusy(false);setMessage('Canceled.')}
 return <div className="full-stack-pane connection-panel" aria-label="GitHub desktop authorization">
  {!session?<><h3>Authorize GitHub</h3><p>Use your system browser. Remembered authorization stays encrypted on this Windows user profile.</p><label className="connection-consent"><input type="checkbox" checked={remember&&available} disabled={!available||busy} onChange={e=>setRemember(e.target.checked)}/> Keep me signed in on this Windows device</label><div className="full-stack-actions"><button className="primary-button" disabled={busy||!configured} onClick={()=>void authorize()}>Continue with GitHub</button><button className="secondary-button" disabled={busy} onClick={()=>void resume()}>Retry saved session</button></div>{installUrl&&<a href={installUrl} target="_blank" rel="noopener noreferrer">Install GitHub App on selected repositories ↗</a>}<button className="secondary-button" disabled={busy} onClick={()=>void disconnect()}>Forget saved authorization</button></>:<>
   <p className="connection-connected">Connected as {session.discovery.account}</p><p>{session.remembered?'Remembered securely on this device':'Session-only authorization'}</p><h3>Select a repository</h3>
   {session.discovery.repositories.length?<RepositoryPicker repositories={session.discovery.repositories} value={repo} disabled={busy} onChange={r=>{setRepo(r?.name??'');setBranch(r?.branch??'');setConsent(false)}}/>:<p>No eligible repositories. Install the GitHub App, then refresh repository list.</p>}
   {repo&&<><label className="full-stack-search">Branch<input value={branch} maxLength={256} disabled={busy} onChange={e=>{setBranch(e.target.value);setConsent(false)}}/></label><label className="connection-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> Read the selected repository and build a local graph</label><button className="primary-button" disabled={busy||!consent} onClick={()=>void build()}>{busy?'Working…':'Build repository graph'}</button></>}
   <div className="full-stack-actions"><button className="secondary-button" disabled={busy} onClick={()=>void resume()}>Refresh repository list</button><button className="secondary-button" onClick={()=>void disconnect()}>Sign out &amp; forget</button></div>
  </>}
  {busy&&<button className="secondary-button" onClick={cancel}>Cancel</button>}
  {message&&<p className="full-stack-status" role="status">{message}</p>}
  <p>GitHub can revoke or expire access. Sign out removes local credentials; to revoke provider authorization use <a href="https://github.com/settings/installations" target="_blank" rel="noopener noreferrer">GitHub settings</a>.</p>
 </div>
}
