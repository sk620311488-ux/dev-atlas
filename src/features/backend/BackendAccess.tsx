import {useEffect,useRef,useState} from 'react'
import {BackendMetadataGraph} from '../connections/BackendMetadataGraph'
import {readWebBackendMetadata} from '../../lib/intelligence/webConnections.mjs'
import {getDesktopConnections} from '../../lib/desktopConnections'
import type {BackendMetadata} from '../../lib/desktopConnections'

export function BackendAccess({fixedProvider}:{fixedProvider?:'supabase'|'firebase'}={}){
 const bridge=getDesktopConnections()
 const [provider,setProvider]=useState<'supabase'|'firebase'>(fixedProvider??'supabase')
 const [projectRef,setProjectRef]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[result,setResult]=useState<BackendMetadata|null>(null),[message,setMessage]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),generation=useRef(0),request=useRef<AbortController|null>(null)
 useEffect(()=>()=>{generation.current++;request.current?.abort();request.current=null;void bridge?.backendCancel().catch(()=>{})},[bridge])
 function clear(){generation.current++;request.current?.abort();request.current=null;void bridge?.backendCancel().catch(()=>{});if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false);setBusy(false);setResult(null);setMessage('');setConsent(false)}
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
  <div className="full-stack-toolbar"><div><h2>Authorize {provider==='supabase'?'Supabase':'Firebase'}</h2><p>Read-only metadata · one request · no workspace account required.</p></div>{(result||busy)&&<button className="secondary-button" onClick={clear}>{busy?'Cancel request':'Clear graph'}</button>}</div>
  {!result&&<div className="full-stack-pane connection-panel">
   <h3>Project authorization</h3>{!fixedProvider&&<label className="full-stack-search">Provider<select disabled={busy} value={provider} onChange={e=>{clear();setProjectRef('');setProvider(e.target.value as 'supabase'|'firebase')}}><option value="supabase">Supabase</option><option value="firebase">Firebase</option></select></label>}
   <label className="full-stack-search">{provider==='supabase'?'Supabase project reference':'Firebase project ID'}<input value={projectRef} disabled={busy} onChange={e=>{setProjectRef(e.target.value);setConsent(false)}} maxLength={32} placeholder={provider==='supabase'?'20-character project ref':'my-firebase-project'}/></label>
    <p>{provider==='supabase'?'Use a scoped management PAT limited to this project and Database read permission. Do not use a legacy full-access token or service-role key.':'Use a short-lived OAuth access token with Firebase read-only scope. Do not use a service account private key.'}</p>
    <label className="full-stack-search">Provider access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} type="password" disabled={busy} autoComplete="off" maxLength={4096} placeholder="Read-only access token"/></label>
    <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize a read-only metadata request to this project.</label>
    <button className="primary-button" disabled={busy||!consent||!tokenPresent||!projectRef.trim()} onClick={()=>void connect()}>{busy?'Authorizing…':'Authorize & build graph'}</button>
    <p>{bridge?'Token is used for one desktop request.':'Web: requests go directly to the selected provider. No DevAtlas server receives the token. If the provider blocks browser requests, use desktop.'} Tokens are not persisted. Provider-token authentication, not full OAuth sign-in. Never share tokens in chat or screenshots.</p>
  </div>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  {result&&<><BackendMetadataGraph key={result.observedAt} result={result}/><details className="full-stack-pane"><summary>Observation details &amp; limitations</summary><p>Project {result.projectRef} · observed {new Date(result.observedAt).toLocaleString()}. Token discarded; this is a snapshot, not an active session.</p><ul>{result.limitations.map(l=><li key={l}>{l}</li>)}</ul></details></>}
 </section>
}
