import {useGraphGate} from '../account/GraphAccountGate'
import {useEffect,useRef,useState} from 'react'
import {BackendMetadataGraph} from '../connections/BackendMetadataGraph'
import {ProviderOAuthButton} from '../connections/ProviderOAuthButton'
import {readWebBackendMetadata} from '../../lib/intelligence/webConnections.mjs'
import {discoverOAuthBackendProjects,readOAuthBackendGraph} from '../../lib/intelligence/oauthBackend.mjs'
import type {OAuthProjectList} from '../../lib/intelligence/oauthBackend.mjs'
import type {OAuthGrant} from '../../lib/intelligence/oauthProtocol.mjs'
import {getDesktopConnections} from '../../lib/desktopConnections'
import type {BackendMetadata} from '../../lib/desktopConnections'

export function BackendAccess({fixedProvider}:{fixedProvider?:'supabase'|'firebase'}={}){
 const gate=useGraphGate()
 const bridge=getDesktopConnections()
 const [provider,setProvider]=useState<'supabase'|'firebase'>(fixedProvider??'supabase')
 const [projectRef,setProjectRef]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[result,setResult]=useState<BackendMetadata|null>(null),[message,setMessage]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false),[projects,setProjects]=useState<OAuthProjectList|null>(null),[oauthPending,setOAuthPending]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),generation=useRef(0),request=useRef<AbortController|null>(null),oauthToken=useRef<string|null>(null),expiry=useRef(0)
 useEffect(()=>()=>{generation.current++;request.current?.abort();request.current=null;oauthToken.current=null;void bridge?.backendCancel().catch(()=>{})},[bridge])
 function clear(){generation.current++;request.current?.abort();request.current=null;void bridge?.backendCancel().catch(()=>{});if(tokenInput.current)tokenInput.current.value='';oauthToken.current=null;expiry.current=0;setProjects(null);setTokenPresent(false);setBusy(false);setResult(null);setMessage('');setConsent(false);setProjectRef('')}
 async function authorize(grant:OAuthGrant,signal:AbortSignal){
  const current=++generation.current,controller=new AbortController();request.current=controller
  const cancelDiscovery=()=>{controller.abort();generation.current++;void bridge?.backendCancel().catch(()=>{});setBusy(false);request.current=null}
  signal.addEventListener('abort',cancelDiscovery,{once:true})
  if(signal.aborted){cancelDiscovery();return}
  setBusy(true);setMessage('Discovering accessible projects…')
  try{
   const options={provider,token:grant.accessToken,consent:true}
   const found=bridge?await bridge.backendProjects(options):await discoverOAuthBackendProjects({...options,signal:controller.signal})
   if(current===generation.current){oauthToken.current=grant.accessToken;expiry.current=Date.now()+grant.expiresIn*1000;setProjects(found);setProjectRef('');setConsent(false);setMessage(found.projects.length?'Authorized. Choose the project to inspect.':'No accessible projects found.')}
  }catch{if(current===generation.current)setMessage('Project discovery failed. Check read-only scopes and network. Desktop can bypass browser CORS restrictions.')}
  finally{signal.removeEventListener('abort',cancelDiscovery);if(current===generation.current){setBusy(false);request.current=null}}
 }
 async function connect(){
  if(busy||oauthPending||!consent||!projectRef.trim())return
  const isOAuth=Boolean(projects)
  const token=isOAuth?oauthToken.current:tokenInput.current?.value
  if(!token)return
  if(isOAuth&&(Date.now()>=expiry.current||!projects?.projects.some(p=>p.ref===projectRef))){clear();setMessage('Authorization expired or project unavailable. Reconnect.');return}
  const current=++generation.current
  if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false)
  setBusy(true);setResult(null);setMessage('Checking project authorization…')
  try{
   const options={provider,projectRef:projectRef.trim(),token,consent:true}
   const controller=new AbortController();request.current=controller
   const metadata=bridge?await bridge.backendRead(options):isOAuth?await readOAuthBackendGraph({...options,signal:controller.signal}):await readWebBackendMetadata({...options,signal:controller.signal})
   if(current===generation.current){setResult(metadata);oauthToken.current=null;setProjects(null);setMessage('Read-only provider metadata received. Token discarded.')}
  }catch{if(current===generation.current)setMessage('Connection failed. Check project ID, token scope, expiry and network. On web, the provider must allow cross-origin requests (CORS); desktop is the fallback.')}
  finally{if(current===generation.current){setBusy(false);setConsent(false);request.current=null}}
 }
 return <section className="full-stack-atlas" aria-label="Backend access">
  <div className="full-stack-toolbar"><div><h2>Authorize {provider==='supabase'?'Supabase':'Firebase'}</h2><p>Read-only project metadata · no DevAtlas account required.</p></div>{(result||busy||projects)&&<button className="secondary-button" onClick={clear}>{busy?'Cancel request':result?'Clear graph':'Disconnect'}</button>}</div>
  {!result&&<div className="full-stack-pane connection-panel">
    {!fixedProvider&&<label className="full-stack-search">Provider<select disabled={busy||oauthPending} value={provider} onChange={e=>{clear();setProvider(e.target.value as 'supabase'|'firebase')}}><option value="supabase">Supabase</option><option value="firebase">Firebase</option></select></label>}
    {!projects?<><ProviderOAuthButton key={provider} provider={provider} disabled={busy} onPending={setOAuthPending} onGrant={authorize}/><details className="oauth-advanced"><summary>Advanced: connect using an access token</summary><div className="oauth-advanced-fields">
    <label className="full-stack-search">{provider==='supabase'?'Supabase project reference':'Firebase project ID'}<input value={projectRef} disabled={busy} onChange={e=>{setProjectRef(e.target.value);setConsent(false)}} maxLength={32} placeholder={provider==='supabase'?'20-character project ref':'my-firebase-project'}/></label>
    <p>{provider==='supabase'?'Use a scoped management PAT limited to this project and Database read permission. Never use a legacy full-access token or service-role key.':'Use a short-lived OAuth token with Firebase read-only scope. Never use a service account key.'}</p>
    <label className="full-stack-search">Provider access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} type="password" disabled={busy||oauthPending} autoComplete="off" maxLength={4096} placeholder="Read-only access token"/></label>
    <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize a read-only metadata request to this project.</label>
    <button className="primary-button" disabled={busy||oauthPending||!consent||!tokenPresent||!projectRef.trim()} onClick={()=>gate('Connections',()=>void connect())}>{busy?'Authorizing…':'Authorize & build graph'}</button>
    </div></details></>:<>
    <p className="connection-connected">Account authorized · {projects.projects.length} accessible projects{projects.truncated?' (bounded list)':''}</p>
    <label className="full-stack-search">Project<select value={projectRef} aria-label="Project" disabled={busy} onChange={e=>{setProjectRef(e.target.value);setConsent(false)}}><option value="">Select a project</option>{projects.projects.map(p=><option key={p.ref} value={p.ref}>{p.name} · {p.ref}</option>)}</select></label>
    <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Read metadata for this project.</label>
    <button className="primary-button" disabled={busy||!consent||!projectRef} onClick={()=>gate('Connections',()=>void connect())}>Build project graph</button>
    </>}
    <p>Tokens are not persisted. No database rows, service-role keys or account passwords are requested. Never share any token.</p>
  </div>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  {result&&<><BackendMetadataGraph key={result.observedAt} result={result}/><details className="full-stack-pane"><summary>Observation details &amp; limitations</summary><p>Project {result.projectRef} · observed {new Date(result.observedAt).toLocaleString()}. Token discarded; this is a snapshot, not an active session.</p><ul>{result.limitations.map(l=><li key={l}>{l}</li>)}</ul></details></>}
 </section>
}
