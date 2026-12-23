import {useEffect,useRef,useState} from 'react'
import {readWebBackendMetadata} from '../../lib/intelligence/webConnections.mjs'
import {getDesktopConnections} from '../../lib/desktopConnections'
import type {BackendMetadata} from '../../lib/desktopConnections'

export function BackendAccess(){
 const bridge=getDesktopConnections()
 const [provider,setProvider]=useState<'supabase'|'firebase'>('supabase')
 const [projectRef,setProjectRef]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[result,setResult]=useState<BackendMetadata|null>(null),[message,setMessage]=useState(''),[filter,setFilter]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),generation=useRef(0),request=useRef<AbortController|null>(null)
 useEffect(()=>()=>{generation.current++;request.current?.abort();request.current=null;void bridge?.backendCancel().catch(()=>{})},[bridge])
 function clear(){generation.current++;request.current?.abort();request.current=null;void bridge?.backendCancel().catch(()=>{});if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false);setBusy(false);setResult(null);setMessage('');setFilter('');setConsent(false)}
 async function connect(){
  if(busy||!consent||!tokenInput.current?.value)return
  const current=++generation.current
  const token=tokenInput.current.value
  tokenInput.current.value='';setTokenPresent(false)
  setBusy(true);setResult(null);setMessage('Checking provider authorization…')
  try{
   const options={provider,projectRef:projectRef.trim(),token,consent:true}
   const controller=new AbortController();request.current=controller
   const metadata=bridge?await bridge.backendRead(options):await readWebBackendMetadata({...options,signal:controller.signal})
   if(current===generation.current){setResult(metadata);setMessage('Read-only provider metadata received. Token was discarded.')}
  }catch{if(current===generation.current)setMessage('Connection failed. Check project ID, token type, scope, expiry and network. On web, the provider must also allow cross-origin requests (CORS); desktop is the fallback.')}
  finally{if(current===generation.current){setBusy(false);setConsent(false);request.current=null}}
 }
 return <section className="full-stack-atlas" aria-label="Backend access">
  <div className="full-stack-toolbar"><div><h2>Backend Access</h2><p>Optional read-only provider metadata connection; no DevAtlas account required.</p></div>{(result||busy)&&<button className="secondary-button" onClick={clear}>{busy?'Cancel request':'Disconnect and clear'}</button>}</div>
  <div className="full-stack-pane connection-panel">
   <h3>Connect a backend</h3><label className="full-stack-search">Provider<select disabled={busy} value={provider} onChange={e=>{clear();setProjectRef('');setProvider(e.target.value as 'supabase'|'firebase')}}><option value="supabase">Supabase</option><option value="firebase">Firebase</option></select></label>
   <label className="full-stack-search">{provider==='supabase'?'Supabase project reference':'Firebase project ID'}<input value={projectRef} disabled={busy} onChange={e=>{setProjectRef(e.target.value);setConsent(false)}} maxLength={32} placeholder={provider==='supabase'?'20-character project ref':'my-firebase-project'}/></label>
    <p>{provider==='supabase'?'Use a scoped management PAT limited to this project and Database read permission. Do not use a legacy full-access token or service-role key.':'Use a short-lived OAuth access token with Firebase read-only scope. Do not use a service account private key.'}</p>
    <label className="full-stack-search">Provider access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} type="password" disabled={busy} autoComplete="off" maxLength={4096} placeholder="Read-only access token"/></label>
    <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize a read-only metadata request to this project.</label>
    <button className="primary-button" disabled={busy||!consent||!tokenPresent||!projectRef.trim()} onClick={()=>void connect()}>{busy?'Connecting…':'Connect with access token'}</button>
    <p>{bridge?'Token is used for one desktop request.':'Web: requests go directly to the selected provider. No DevAtlas server receives the token. If the provider blocks browser requests, use desktop.'} Tokens are not persisted. Provider-token authentication, not full OAuth sign-in.</p>
  </div>
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  {result&&<div className="full-stack-pane"><h3>Connected metadata · {result.provider}</h3><p>Project {result.projectRef} · observed {new Date(result.observedAt).toLocaleString()}</p>
   {'objects'in result.metadata?<><label className="full-stack-search">Filter schema objects<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Table or object name"/></label><p>{result.metadata.objects.length} objects{result.metadata.truncated?' · response capped':''}</p><ul className="full-stack-node-list">{result.metadata.objects.filter(o=>o.name.toLowerCase().includes(filter.toLowerCase())).slice(0,100).map(o=><li key={o.name}><details><summary>{o.name} · {o.columns.length} columns</summary><p>{o.columns.join(', ')||'No columns exposed'}</p></details></li>)}</ul></>:<p>Project {result.metadata.projectId} · {result.metadata.state}</p>}
   <ul>{result.limitations.map(l=><li key={l}>{l}</li>)}</ul>
  </div>}
 </section>
}
