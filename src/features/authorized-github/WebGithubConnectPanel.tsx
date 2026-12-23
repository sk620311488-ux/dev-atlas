import {useEffect,useRef,useState} from 'react'
import {importWebGithubGraph} from '../../lib/intelligence/webConnections.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'

export function WebGithubConnectPanel({onGraph}:{onGraph:(graph:AuthorizedGithubGraph)=>void}){
 const [repository,setRepository]=useState(''),[branch,setBranch]=useState(''),[consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const [tokenPresent,setTokenPresent]=useState(false)
 const tokenInput=useRef<HTMLInputElement>(null),request=useRef<AbortController|null>(null)
 useEffect(()=>()=>request.current?.abort(),[])
 function cancel(){
  request.current?.abort();request.current=null;setBusy(false);setConsent(false);setMessage('Request canceled.')
  if(tokenInput.current)tokenInput.current.value='';setTokenPresent(false)
 }
 async function connect(){
  if(busy||!consent||!tokenInput.current?.value)return
  const token=tokenInput.current.value
  tokenInput.current.value='';setTokenPresent(false)
  const controller=new AbortController();request.current=controller
  setBusy(true);setMessage('Verifying GitHub authorization and analyzing source…')
  try{
   const {account,graph}=await importWebGithubGraph({repository:repository.trim(),branch:branch.trim(),token,consent:true,signal:controller.signal})
   if(controller.signal.aborted)return
   onGraph(graph);setMessage('Verified as '+account+'. Repository graph imported. Token discarded.')
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'GitHub connection failed.')}
  finally{if(!controller.signal.aborted){request.current=null;setBusy(false);setConsent(false)}}
 }
 return <div className="full-stack-pane connection-panel" aria-label="GitHub web connection">
  <h3>Authorize GitHub with token</h3>
  <p>Import a private repository with a short-lived fine-grained access token. Select only the intended repository and grant Contents and Metadata read access. Never enter your GitHub password or a classic token.</p>
  <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token ↗</a>
  <label className="full-stack-search">Repository<input disabled={busy} value={repository} onChange={e=>{setRepository(e.target.value);setConsent(false)}} placeholder="owner/repository" maxLength={140} autoComplete="off"/></label>
  <label className="full-stack-search">Branch (optional)<input disabled={busy} value={branch} onChange={e=>{setBranch(e.target.value);setConsent(false)}} placeholder="Default branch" maxLength={256} autoComplete="off"/></label>
  <label className="full-stack-search">Fine-grained GitHub access token<input ref={tokenInput} onChange={e=>setTokenPresent(Boolean(e.target.value))} disabled={busy} type="password" autoComplete="off" maxLength={300} placeholder="github_pat_…"/></label>
  <label className="connection-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I authorize DevAtlas to read this repository's supported source and analyze it in my browser.</label>
  <button className="primary-button" disabled={busy||!consent||!tokenPresent||!repository.trim()} onClick={()=>void connect()}>{busy?'Authorizing…':'Authorize & build graph'}</button>
  {busy&&<button className="secondary-button" onClick={cancel}>Cancel request</button>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
  <p>Requests go directly to GitHub; tokens are never saved. Use only restricted disposable tokens. OAuth account sign-in remains available through the desktop device flow with a registered GitHub App.</p>
 </div>
}
