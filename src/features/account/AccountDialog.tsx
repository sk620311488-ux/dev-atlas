import { useEffect, useRef, useState, type FormEvent } from 'react'
import { accountErrorMessage, accountRedirectUrl, readAccountProviders, type AccountProvider, type ProviderAvailability } from '../../lib/accountAuth'
import type { useAccount } from './useAccount'
import './account.css'

type Mode = 'signin' | 'signup' | 'forgot'
type Props = { account: ReturnType<typeof useAccount>; dark: boolean; graphMode?: boolean; onClose: () => void; onWorkspace: () => void }

export function AccountDialog({ account, dark, graphMode = false, onClose, onWorkspace }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [availability, setAvailability] = useState<ProviderAvailability | null>(null)
  const [availabilityFailed, setAvailabilityFailed] = useState(false)
  const { client, user, loading, recovery, setRecovery, callbackError, clearCallbackError } = account
  useEffect(() => {
    dialog.current?.showModal()
    const controller = new AbortController()
    if (client) void readAccountProviders(controller.signal).then(setAvailability).catch(() => {
      if (!controller.signal.aborted) setAvailabilityFailed(true)
    })
    return () => controller.abort()
  }, [client])
  const redirect = accountRedirectUrl(window.location)
  function continueToWorkspace() { dialog.current?.close(); onWorkspace() }


  function changeMode(next: Mode) {
    setMode(next); setPassword(''); setError(''); setNotice(''); clearCallbackError()
  }

  async function social(provider: AccountProvider) {
    if (!client || !redirect || busy) return
    setError(''); setNotice(''); clearCallbackError(); setBusy(true)
    try {
      const { error: authError } = await client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirect,
          scopes: provider === 'google' ? 'openid email profile' : 'user:email',
        },
      })
      if (authError) throw authError
    } catch (err) { setError(accountErrorMessage(err)); setBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !redirect || busy) return
    setError(''); setNotice(''); clearCallbackError(); setBusy(true)
    try {
      if (recovery) {
        const { error: authError } = await client.auth.updateUser({ password })
        if (authError) throw authError
        setRecovery(false)
        setNotice('Password updated successfully.')
      } else if (mode === 'signin') {
        const { error: authError } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
      } else if (mode === 'signup') {
        const { data, error: authError } = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirect } })
        if (authError) throw authError
        if (!data.session) setNotice('If registration is available for this email, check your inbox and confirm it in this browser.')
      } else {
        const { error: authError } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect })
        if (authError) throw authError
        setNotice('If this email has an account, a password reset link will arrive shortly. Open it in this browser.')
      }
    } catch (err) { setError(accountErrorMessage(err)) }
    finally { setPassword(''); setBusy(false) }
  }

  async function signOut() {
    if (!client || busy) return
    setError(''); setNotice(''); clearCallbackError(); setBusy(true)
    try {
      const { error: authError } = await client.auth.signOut({ scope: 'local' })
      if (authError) throw authError
      setRecovery(false); changeMode('signin'); setNotice('Signed out of this browser.')
    } catch (err) { setError(accountErrorMessage(err)) }
    finally { setBusy(false) }
  }

  const title = recovery ? 'Set a new password' : user ? 'Your account' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Sign in to DevAtlas'
  const showProviders = !recovery && !user && mode === 'signin'
  const emailEnabled = availability?.email !== false
  const canSubmit = !busy && !loading && Boolean(client) && (recovery || (emailEnabled && (mode !== 'signup' || availability?.signup !== false)))
  const displayedError = error || callbackError
  return (
    <dialog ref={dialog} className="account-dialog" data-account-theme={dark ? 'dark' : 'light'} aria-labelledby="account-heading" onCancel={e => { e.preventDefault(); if (!recovery) onClose() }}>
      <div className="account-dialog-inner">
        <header className="account-brand-row"><span className="account-brand"><span className="brand-mark">D</span> devatlas</span><button className="account-close" type="button" aria-label="Close account" disabled={recovery} onClick={onClose}>×</button></header>
        <h2 id="account-heading">{title}</h2>
        <p className="account-intro">{recovery ? 'Enter a new password for your DevAtlas account.' : user ? 'Manage your DevAtlas identity and browser session.' : 'Your account is separate from repository and backend connections.'}</p>
        {!client ? <div role="status" className="account-message">Account sign-in needs supported browser storage and the DevAtlas website. You can still use the local workspace.</div> :
          loading ? <div role="status" className="account-message">Checking your session…</div> :
          user && !recovery ? <>
            <div className="account-profile"><span aria-hidden="true">{(user.email || 'D').slice(0, 1).toUpperCase()}</span><div><strong>{user.email || 'DevAtlas user'}</strong><small>Signed in on this browser</small></div></div>
            <p className="account-privacy">Your graphs, code, projects and connection credentials are not synced to this account. Local workspace data remains on this device, including after sign-out.</p>
            <button className="account-primary" type="button" onClick={continueToWorkspace}>{graphMode ? 'Continue to graph' : 'Continue to workspace'} <span aria-hidden="true">→</span></button>
            <button className="account-secondary" type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
          </> : <>
            {graphMode && <p className="account-provider-note">Social sign-in opens a new page. You can return to this graph tool, but may need to select source files or reconnect your provider again.</p>}
            {showProviders && <>
              <div className="account-provider-buttons">
                <button className="account-secondary" type="button" disabled={busy || availability?.google === false} onClick={() => void social('google')}><span className="account-provider-icon account-google" aria-hidden="true">G</span> Sign in with Google</button>
                <button className="account-secondary" type="button" disabled={busy || availability?.github === false} onClick={() => void social('github')}><span className="account-provider-icon" aria-hidden="true">GH</span> Sign in with GitHub</button>
              </div>
              {(availability?.github === false || availability?.google === false) && <p className="account-provider-note">{[availability.google === false ? 'Google' : '', availability.github === false ? 'GitHub' : ''].filter(Boolean).join(' and ')} sign-in is awaiting provider configuration.</p>}
              {availabilityFailed && <p className="account-provider-note">Could not check provider availability. You can still try signing in.</p>}
              <div className="account-divider"><span>or use email</span></div>
            </>}
            <form className="account-form" onSubmit={submit}>
              {!recovery && <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" disabled={busy || !emailEnabled} /></label>}
              {(recovery || mode !== 'forgot') && <label>{recovery ? 'New password' : 'Password'}<input required type="password" autoComplete={recovery || mode === 'signup' ? 'new-password' : 'current-password'} minLength={recovery || mode === 'signup' ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} disabled={busy || (!recovery && !emailEnabled)} placeholder={recovery || mode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>}
              {!recovery && mode === 'signin' && <button className="account-link account-forgot" type="button" onClick={() => changeMode('forgot')} disabled={busy || !emailEnabled}>Forgot password?</button>}
              {!emailEnabled && !recovery && <p className="account-provider-note">Email sign-in is not currently enabled.</p>}
              {mode === 'signup' && availability?.signup === false && <p className="account-provider-note">Account registration is not currently enabled.</p>}
              <button className="account-primary" type="submit" disabled={!canSubmit}>{busy ? 'Please wait…' : recovery ? 'Update password' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}</button>
            </form>
            {!recovery && <p className="account-switch">{mode === 'signin' ? <>New to DevAtlas? <button type="button" className="account-link" disabled={busy || availability?.signup === false} onClick={() => changeMode('signup')}>Create an account</button></> : <button type="button" className="account-link" disabled={busy} onClick={() => changeMode('signin')}>Back to sign in</button>}</p>}
            {recovery && <button type="button" className="account-link" disabled={busy} onClick={() => void signOut()}>Cancel password reset and sign out</button>}
          </>}
        {displayedError && <div className="account-message account-error" role="alert">{displayedError}</div>}
        {notice && <div className="account-message" role="status">{notice}</div>}
        {!user && !recovery && <footer className="account-footer"><button type="button" className="account-link" onClick={continueToWorkspace}>{graphMode ? 'Continue as guest' : 'Continue without an account'}</button><small>Local-first. No source code is uploaded by sign-in.</small></footer>}
      </div>
    </dialog>
  )
}
