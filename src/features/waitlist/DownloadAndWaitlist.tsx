import {useEffect,useRef,useState} from 'react'
import {joinWaitlist,validWaitlistEndpoint} from '../../lib/waitlist.mjs'
import {waitlistEndpoint,waitlistPublicKey} from '../../lib/waitlistConfig.mjs'

const releases='https://github.com/skdevforge/dev-atlas/releases'
import {desktopRelease as desktop} from '../../lib/distribution.mjs'
const installer=desktop.installer

export function DownloadAndWaitlist({waitlistOnly=false}:{waitlistOnly?:boolean}){
 const configured=validWaitlistEndpoint(waitlistEndpoint)&&Boolean(waitlistPublicKey)
 const [email,setEmail]=useState(''),[consent,setConsent]=useState(false),[honey,setHoney]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[joined,setJoined]=useState(false)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 async function submit(){
  if(!configured||busy||!consent)return
  controller.current=new AbortController()
  const request=controller.current
  setBusy(true);setMessage('')
  try{
   await joinWaitlist({endpoint:waitlistEndpoint,publicKey:waitlistPublicKey,email,consent,honey,signal:request.signal})
   if(!request.signal.aborted){setJoined(true);setEmail('');setConsent(false);setMessage('Your request has been recorded. Email verification and update delivery are not active yet.')}
  }catch(error){if(!request.signal.aborted)setMessage(error instanceof Error?error.message:'Registration failed.')}
  finally{if(!request.signal.aborted)setBusy(false)}
 }
 return <section className={waitlistOnly?"release-cta waitlist-only":"release-cta"} aria-label="Download and waitlist">
  {!waitlistOnly&&<div className="release-download">
   <span className="release-icon" aria-hidden="true">↓</span>
   <h2>Unlock the full DevAtlas experience.</h2>
   <p>For full access, download our desktop app for Windows. Analyze complex repositories and work with the desktop connection tools.</p>
   <a className="primary-button release-button" href={installer} target="_blank" rel="noopener noreferrer">Download DevAtlas for Windows <span aria-hidden="true">↗</span></a>
   <p className="release-meta">v{desktop.version} · Windows x64 · Free &amp; open source</p>
   <a className="release-link" href={releases} target="_blank" rel="noopener noreferrer">All releases &amp; checksums ↗</a>
  </div>}
  <div className="release-waitlist" id="devatlas-waitlist">
   <h2>Join the DevAtlas waitlist</h2>
   <p>Get email updates about upcoming features, releases and early access.</p>
   {configured?(joined?<p className="waitlist-message" role="status">{message}</p>:<form className="waitlist-form" onSubmit={event=>{event.preventDefault();void submit()}}>
    <label htmlFor="waitlist-email">Email address</label>
    <div className="waitlist-fields"><input id="waitlist-email" type="email" required autoComplete="email" disabled={busy} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" maxLength={254}/><button className="primary-button" disabled={busy||!consent||!email.trim()} type="submit">{busy?'Joining…':'Join waitlist'}</button></div>
    <div className="visually-hidden" aria-hidden="true"><label htmlFor="waitlist-website">Leave empty</label><input id="waitlist-website" tabIndex={-1} autoComplete="off" value={honey} onChange={e=>setHoney(e.target.value)}/></div>
    <label className="connection-consent"><input type="checkbox" required checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> I agree to receive occasional DevAtlas product updates by email.</label>
    <small>Your email is stored separately from your local workspace. Your address will not be used to send updates until verification and unsubscribe are available.</small>
    {message&&<p role="status" className="waitlist-message">{message}</p>}
   </form>):<div className="waitlist-form"><p className="waitlist-message">Email registration is coming soon. Follow DevAtlas releases on GitHub in the meantime.</p><a className="secondary-button release-button" href={releases} target="_blank" rel="noopener noreferrer">Follow releases ↗</a></div>}
  </div>
 </section>
}
