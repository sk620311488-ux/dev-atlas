import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { getAccountClient, hasAccountCallback, clearAccountCallback, accountErrorMessage } from '../../lib/accountAuth'

export function useAccount() {
  const [callback] = useState(() => hasAccountCallback(new URL(window.location.href)))
  const [client] = useState(getAccountClient)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(client))
  const [recovery, setRecovery] = useState(false)
  const [callbackError, setCallbackError] = useState('')
  useEffect(() => {
    if (!client) return
    let active = true
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return
      setUser(session?.user ?? null)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
    })
    if (callback) {
      void client.auth.initialize().then(({ error }) => {
        if (!active) return
        if (error) {
          setCallbackError(accountErrorMessage(error))
          clearAccountCallback(new URL(window.location.href))
        } else {
          // The SDK validates PKCE and removes the successful callback code.
          // A code with no matching verifier must never look like success.
          const url = new URL(window.location.href)
          if (hasAccountCallback(url)) {
            setCallbackError('This link could not be verified. Start again in the same browser.')
            clearAccountCallback(url)
          }
        }
      }).catch(() => {
        if (active) { setCallbackError('Could not complete account sign-in. Try again.'); clearAccountCallback(new URL(window.location.href)) }
      })
    }
    return () => { active = false; subscription.unsubscribe() }
  }, [client, callback])
  return { client, user, loading, recovery, setRecovery, callback, callbackError, clearCallbackError: () => setCallbackError('') }
}
