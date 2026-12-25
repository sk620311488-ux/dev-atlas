import {useGraphGate} from '../account/GraphAccountGate'
import {useEffect,useRef,useState} from 'react'
import {getDesktopConnections} from '../../lib/desktopConnections'
import {authorizationUrl,exchangeOAuthCode,getOAuthConfiguration,newOauthVerifier,oauthChallenge,oauthState,validAuthorizationCode} from '../../lib/intelligence/oauthProtocol.mjs'
import type {OAuthProvider,OAuthGrant} from '../../lib/intelligence/oauthProtocol.mjs'
const labels={github:'Continue with GitHub',supabase:'Connect Supabase',firebase:'Continue with Google'}
export function ProviderOAuthButton({provider,onGrant,onPending,disabled=false}:{provider:OAuthProvider;onGrant:(grant:OAuthGrant,signal:AbortSignal)=>void|Promise<void>;onPending?:(pending:boolean)=>void;disabled?:boolean}){
 const gate=useGraphGate()
 const bridge=getDesktopConnections()
 const [config,setConfig]=useState<{clientId:string;installUrl?:string}|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const request=useRef<AbortController|null>(null),popup=useRef<Window|null>(null)
 const supported=Boolean(bridge)||location.origin==='https://skdevforge.github.io'
 useEffect(()=>{
  let alive=true;const controller=new AbortController()
  setLoading(true);setConfig(null);setMessage('')
  void (async()=>{try{
   if(!supported)return
   const settings=bridge?await bridge.oauthConfig():await getOAuthConfiguration({signal:controller.signal})
   if(alive)setConfig(settings[provider])
  }catch{if(alive)setMessage('Direct authorization is temporarily unavailable.')}finally{if(alive)setLoading(false)}})()
  return()=>{alive=false;controller.abort();request.current?.abort();popup.current?.close();if(request.current)void bridge?.oauthCancel().catch(()=>{});onPending?.(false)}
 },[provider,bridge,supported])
 function cancel(){request.current?.abort();request.current=null;popup.current?.close();popup.current=null;void bridge?.oauthCancel().catch(()=>{});setBusy(false);onPending?.(false);setMessage('Authorization canceled.')}
 async function connect(){
  if(busy||disabled||!config)return
  const controller=new AbortController();request.current=controller;setBusy(true);onPending?.(true);setMessage('Complete the account authorization in your browser.')
  let channel:BroadcastChannel|null=null,timer:number|undefined,messageListener:((event:MessageEvent)=>void)|null=null
  try{
   let grant:OAuthGrant
   if(bridge)grant=await bridge.oauthAuthorize({provider,consent:true})
   else{
    // Open synchronously from the trusted user click, before computing PKCE.
    const win=window.open('about:blank','devatlas-oauth-'+newOauthVerifier(),'popup,width=550,height=720')
    if(!win)throw Error('Allow the authorization popup and try again.')
    popup.current=win
    const verifier=newOauthVerifier(),nonce=newOauthVerifier(),state=oauthState(nonce)
    channel=new BroadcastChannel('devatlas-oauth-'+nonce)
    const received=new Promise<string>((resolve,reject)=>{
     const accept=(data:{state?:string;error?:string;code?:string})=>{if(data?.state!==state)return;if(data.error||!validAuthorizationCode(data.code))reject(Error('Authorization declined.'));else resolve(data.code!)}
     channel!.onmessage=event=>accept(event.data)
     messageListener=event=>{if(event.origin===location.origin&&event.source===win)accept(event.data)}
     window.addEventListener('message',messageListener)
     controller.signal.addEventListener('abort',()=>reject(Error('Authorization canceled.')),{once:true})
     timer=window.setTimeout(()=>reject(Error('Authorization expired.')),180000)
    });received.catch(()=>{})
    win.location.replace(authorizationUrl(provider,config.clientId,state,await oauthChallenge(verifier)))
    const code=await received
    if(controller.signal.aborted)return
    grant=await exchangeOAuthCode(provider,code,verifier,{signal:controller.signal})
   }
   if(controller.signal.aborted)return
   await onGrant(grant,controller.signal)
   if(!controller.signal.aborted)setMessage('')
  }catch{if(!controller.signal.aborted)setMessage('Authorization did not complete. Check popup, consent, provider setup and network.')}
  finally{if(timer!==undefined)clearTimeout(timer);channel?.close();if(messageListener)window.removeEventListener('message',messageListener);popup.current?.close();popup.current=null;if(!controller.signal.aborted){setBusy(false);request.current=null;onPending?.(false)}}
 }
 return <div className="oauth-primary">
  <div className="oauth-primary-copy"><strong>Connect your account</strong><p>Authorize read-only access using the provider’s own sign-in page. DevAtlas never asks for your account password.</p></div>
  <button type="button" className="primary-button oauth-action" disabled={disabled||busy||!config||loading} onClick={()=>gate('Connections',()=>void connect())}>{busy?'Waiting for authorization…':labels[provider]}<span aria-hidden="true">↗</span></button>
  {config?.installUrl&&<a href={config.installUrl} target="_blank" rel="noopener noreferrer">Install DevAtlas GitHub App on selected repositories ↗</a>}
  {busy&&<button className="secondary-button" onClick={cancel}>Cancel authorization</button>}
  {!config&&!loading&&<p className="oauth-unavailable">{supported?'Direct authorization is not configured or is unavailable. Use advanced access below.':'Direct authorization is available on the hosted workspace or Windows app. Use advanced access for local web sessions.'}</p>}
  {!config&&!loading&&supported&&<a href="https://github.com/skdevforge/dev-atlas/blob/main/docs/OAUTH_SETUP.md" target="_blank" rel="noopener noreferrer">Owner setup &amp; activation ↗</a>}
  {message&&<p role="status" className="full-stack-status">{message}</p>}
 </div>
}
