import {createContext, useContext, useEffect, useRef} from 'react'
import './account.css'

export type GraphDestination = 'Code Atlas' | 'Full-stack Atlas' | 'Connections' | 'Code Atlas GitHub' | 'Full-stack Atlas GitHub' | 'Full-stack Atlas backend'
type GraphAction = () => void
export type GraphGate = (destination: GraphDestination, action: GraphAction) => void
export const GraphAccountGate = createContext<GraphGate>((_destination, action) => action())
export const useGraphGate = () => useContext(GraphAccountGate)

const GUEST_KEY = 'devatlas.graph-guest.v1'
const RESUME_KEY = 'devatlas.graph-signin-return.v1'
export function guestChosen(): boolean {
  try { return sessionStorage.getItem(GUEST_KEY) === 'yes' } catch { return false }
}
export function rememberGuest() {
  try { sessionStorage.setItem(GUEST_KEY, 'yes') } catch { /* in-memory choice still works */ }
}
export function rememberGraphDestination(destination: GraphDestination) {
  try { sessionStorage.setItem(RESUME_KEY, destination) } catch { /* do not persist source or credentials */ }
}
export function readGraphDestination(): GraphDestination | null {
  try {
    const destination = sessionStorage.getItem(RESUME_KEY)
    return destination && ['Code Atlas','Full-stack Atlas','Connections','Code Atlas GitHub','Full-stack Atlas GitHub','Full-stack Atlas backend'].includes(destination) ? destination as GraphDestination : null
  } catch { return null }
}
export function clearGraphDestination() {
  try { sessionStorage.removeItem(RESUME_KEY) } catch { /* nothing else to clear */ }
}

export function GraphStartDialog({dark, signedIn, canSignIn, onSignIn, onGuest, onCancel}: {
  dark: boolean; signedIn: boolean; canSignIn: boolean; onSignIn: () => void; onGuest: () => void; onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  function close(action: () => void) {
    // Close synchronously so a resumed local file picker retains the click gesture.
    dialog.current?.close()
    action()
  }
  return <dialog ref={dialog} className="account-dialog graph-start-dialog" data-account-theme={dark ? 'dark' : 'light'} aria-labelledby="graph-start-heading" onCancel={e => {e.preventDefault();close(onCancel)}}>
    <div className="account-dialog-inner">
      <header className="account-brand-row"><span className="account-brand"><span className="brand-mark">D</span> devatlas</span><button type="button" className="account-close" aria-label="Cancel graph creation" onClick={()=>close(onCancel)}>×</button></header>
      <h2 id="graph-start-heading">Build your graph</h2>
      <p className="account-intro">{signedIn ? 'Your DevAtlas account is ready. Continue to build your graph.' : 'Choose how to continue. Both options give you the same local graph tools.'}</p>
      {signedIn ? <button type="button" className="account-primary" onClick={()=>close(onSignIn)}>Continue to graph</button> : <>
        <button type="button" className="account-primary" disabled={!canSignIn} onClick={()=>close(onSignIn)}>Sign in to DevAtlas <span aria-hidden="true">→</span></button>
        <button type="button" className="account-secondary" onClick={()=>close(onGuest)}>Continue as guest <span aria-hidden="true">→</span></button>
        {!canSignIn && <p className="account-provider-note">Sign-in is unavailable on this browser. Guest access is still available.</p>}
      </>}
      <footer className="account-footer"><small>Your code and graph stay local. Signing in does not upload or sync them.</small></footer>
    </div>
  </dialog>
}
