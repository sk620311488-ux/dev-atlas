import {DesktopRememberedGithubPanel} from './DesktopRememberedGithubPanel'
import {RepositoryPicker} from './RepositoryPicker'
import {WebGithubConnectPanel} from './WebGithubConnectPanel'
import {useEffect,useRef,useState} from 'react'
import {getDesktopConnections} from '../../lib/desktopConnections'
import type {GithubConnectionState} from '../../lib/desktopConnections'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'

export function GithubConnectPanel({onGraph,onResetGraph}:{onGraph:(graph:AuthorizedGithubGraph)=>void;onResetGraph:()=>void}){
 const bridge=getDesktopConnections()
 const [tokenMode,setTokenMode]=useState(true),[manual,setManual]=useState(false)
 const [state,setState]=useState<GithubConnectionState|null>(null)
 const [clientId,setClientId]=useState(''),[consent,setConsent]=useState(false)
 const [repo,setRepo]=useState(''),[branch,setBranch]=useState(''),[importConsent,setImportConsent]=useState(false)
 const [message,setMessage]=useState(''),[working,setWorking]=useState(false)
 const generation=useRef(0),autoInstallation=useRef<number|null>(null)
 useEffect(()=>{
  if(!bridge)return
  let alive=true
  const poll=async()=>{try{const next=await bridge.githubStatus();if(alive)setState(next)}catch{if(alive)setMessage('Desktop connection is unavailable.')}}
  void poll();const timer=setInterval(()=>void poll(),1000)
  return()=>{alive=false;generation.current++;clearInterval(timer);void bridge.githubDisconnect().catch(()=>{})}
 },[bridge])
 async function action<T>(task:()=>Promise<T>,complete:(result:T)=>void){
  const current=generation.current
  setWorking(true);setMessage('')
  try{const result=await task();if(current===generation.current)complete(result)}
  catch{if(current===generation.current)setMessage('The request failed or expired. Check permissions, network and connection state.')}
  finally{if(current===generation.current)setWorking(false)}
 }
 useEffect(()=>{
  if(!bridge||tokenMode||working||state?.busy||state?.phase!=='connected'||state.installationId!==null||state.installations.length!==1)return
  const id=state.installations[0].id
  if(autoInstallation.current===id)return
  autoInstallation.current=id
  void action(()=>bridge.githubRepositories({installationId:id}),setState)
 },[bridge,tokenMode,working,state])
 function disconnect(){
  autoInstallation.current=null
  generation.current++;onResetGraph();setWorking(false);setRepo('');setBranch('');setImportConsent(false)
  if(bridge)void action(()=>bridge.githubDisconnect(),setState)
 }
 const busy=working||Boolean(state?.busy)
 if(!bridge)return <WebGithubConnectPanel onGraph={onGraph} onResetGraph={onResetGraph}/>
 if(tokenMode)return <div aria-label="GitHub connection"><DesktopRememberedGithubPanel onGraph={onGraph} onResetGraph={onResetGraph}/><details className="oauth-advanced" onToggle={event=>setManual(event.currentTarget.open)}><summary>Advanced: session-only manual authorization</summary>{manual&&<WebGithubConnectPanel onGraph={onGraph} onResetGraph={onResetGraph}/>}</details><details className="oauth-advanced"><summary>Advanced: GitHub App device authorization</summary><button className="secondary-button" onClick={()=>{onResetGraph();setTokenMode(false)}}>Use device flow with a registered app</button></details></div>
 return <div className="full-stack-pane connection-panel" aria-label="GitHub connection">
  <h3>1. Authorize GitHub</h3>
  <p>Authorize a GitHub App with device flow enabled and read-only Contents and Metadata access. GitHub credentials stay in the desktop main process.</p>
  {state?.phase!=='connected'&&state?.phase!=='waiting'&&state?.phase!=='authorizing'&&<>
   <label className="full-stack-search">GitHub App client ID<input value={clientId} onChange={e=>setClientId(e.target.value)} placeholder="Iv1… or Ov23…" maxLength={100} autoComplete="off"/></label>
   <label className="connection-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to read-only repository authorization.</label>
   <button className="primary-button" disabled={busy||!consent||clientId.trim().length<6} onClick={()=>void action(()=>bridge.githubStart({clientId:clientId.trim(),consent:true}),setState)}>Authorize GitHub device flow</button>
   <button className="secondary-button" disabled={busy} onClick={()=>setTokenMode(true)}>Back to account authorization</button>
  </>}
  {state?.phase==='authorizing'&&<p role="status">Requesting a device code…</p>}
  {state?.phase==='waiting'&&state.code&&<div className="connection-device"><p>Enter this one-time code on GitHub. Do not share it.</p><code>{state.code.userCode}</code><button className="primary-button" onClick={()=>void action(()=>bridge.githubOpenVerification(),()=>setMessage('GitHub verification opened in your system browser.'))}>Open GitHub verification</button><p>Waiting for your authorization…</p></div>}
  {state?.phase==='connected'&&<>
   <p className="connection-connected">Connected as {state.account}</p><h3>2. Select a repository</h3>
   {!state.installations.length?<p>No eligible read-only installations found. Install your app on a chosen repository and reconnect.</p>:<label className="full-stack-search">GitHub App installation<select disabled={busy} value={state.installationId??''} onChange={e=>{const id=Number(e.target.value);onResetGraph();setRepo('');setBranch('');setImportConsent(false);if(id)void action(()=>bridge.githubRepositories({installationId:id}),setState)}}><option value="">Select installation</option>{state.installations.map(i=><option key={i.id} value={i.id}>{i.account} · {i.selection} repositories</option>)}</select></label>}
   {state.installationId!==null&&<>
    <RepositoryPicker key={state.installationId} repositories={state.repositories} value={repo} disabled={busy} onChange={r=>{onResetGraph();setRepo(r?.name??'');setBranch(r?.branch??'');setImportConsent(false)}}/>
    {!state.repositories.length&&<p>No readable repositories in this installation.</p>}
    {repo&&<><label className="full-stack-search">Branch<input value={branch} onChange={e=>{onResetGraph();setBranch(e.target.value);setImportConsent(false)}} maxLength={256}/></label><label className="connection-consent"><input type="checkbox" checked={importConsent} onChange={e=>setImportConsent(e.target.checked)}/> Read supported source from this repository and build a local metadata graph.</label><button className="primary-button" disabled={busy||!importConsent} onClick={()=>{onResetGraph();void action(()=>bridge.githubImport({repository:repo,branch,consent:true}),result=>{onGraph(result);setMessage('Authorized graph imported locally.');setImportConsent(false)})}}>{busy?'Working…':'Import repository graph'}</button></>}
   </>}
   {state.truncated&&<p>Discovery results are bounded.</p>}
  </>}
  {state&&['authorizing','waiting','connected'].includes(state.phase)&&<button className="secondary-button" onClick={disconnect}>{state.phase==='connected'?'Disconnect GitHub':'Cancel authorization'}</button>}
  {(message||state?.error)&&<p role="status" className="full-stack-status">{message||state?.error}</p>}
  <p>Session-only access. Disconnect or leave this screen to discard the local session. Revoke provider authorization separately on GitHub if needed.</p>
 </div>
}
