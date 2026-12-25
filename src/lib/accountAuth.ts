import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const ACCOUNT_PROJECT_URL = 'https://xakzdffhoysjycqjzmrz.supabase.co'
export const ACCOUNT_PUBLISHABLE_KEY = 'sb_publishable_92_K7tR7fE5KUZ072cC5xw_m1-J7Rwi'
export const ACCOUNT_STORAGE_KEY = 'devatlas-user-auth-v1'
export const ACCOUNT_REDIRECT = 'https://skdevforge.github.io/dev-atlas/'

export type AccountProvider = 'google' | 'github'
export type ProviderAvailability = { google: boolean; github: boolean; email: boolean; signup: boolean }
let client: SupabaseClient | null = null

// Identity-only auth must not persist third-party provider access/refresh tokens.
// Supabase's own session and PKCE verifier remain available for session restoration.
export function createAccountStorage(storage: Storage) {
  return {
    getItem: (key: string) => storage.getItem(key),
    removeItem: (key: string) => storage.removeItem(key),
    setItem(key: string, value: string) {
      if (key === ACCOUNT_STORAGE_KEY) {
        const session = JSON.parse(value)
        if (session && typeof session === 'object') {
          delete session.provider_token
          delete session.provider_refresh_token
          value = JSON.stringify(session)
        }
      }
      storage.setItem(key, value)
    },
  }
}

export function accountRedirectUrl(location: Pick<Location, 'origin' | 'pathname' | 'hostname' | 'protocol'>): string | null {
  if (location.origin === 'https://skdevforge.github.io' && ['/dev-atlas/', '/dev-atlas/index.html'].includes(location.pathname)) return ACCOUNT_REDIRECT
  // For explicitly allowlisted local development/testing only.
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && ['http:', 'https:'].includes(location.protocol)) return location.origin + '/'
  return null
}

export function hasAccountCallback(url: URL): boolean {
  if (!accountRedirectUrl(url)) return false
  return url.searchParams.has('code') || url.searchParams.has('error') ||
    url.searchParams.has('error_code') || /(?:^#|&)(?:access_token|error|error_code)=/.test(url.hash)
}

export function clearAccountCallback(url: URL) {
  for (const key of ['code', 'error', 'error_code', 'error_description', 'sb_flow_id']) url.searchParams.delete(key)
  if (/(?:^#|&)(?:access_token|refresh_token|error|error_code)=/.test(url.hash)) url.hash = ''
  window.history.replaceState(window.history.state, '', url.href)
}

export function getAccountClient(): SupabaseClient | null {
  if (window.devAtlasConnections || !accountRedirectUrl(window.location)) return null
  if (client) return client
  try {
    // PKCE and persisted login cannot work reliably without browser storage.
    const key = ACCOUNT_STORAGE_KEY + '-probe'
    window.localStorage.setItem(key, '1')
    window.localStorage.removeItem(key)
    client = createClient(ACCOUNT_PROJECT_URL, ACCOUNT_PUBLISHABLE_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: ACCOUNT_STORAGE_KEY,
        storage: createAccountStorage(window.localStorage),
      },
    })
    return client
  } catch {
    return null
  }
}

export async function readAccountProviders(signal?: AbortSignal): Promise<ProviderAvailability> {
  const response = await fetch(ACCOUNT_PROJECT_URL + '/auth/v1/settings', {
    headers: { apikey: ACCOUNT_PUBLISHABLE_KEY },
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal,
  })
  if (!response.ok) throw new Error('Provider availability unavailable')
  const settings = await response.json()
  if (!settings.external || typeof settings.external !== 'object') throw new Error('Invalid provider availability')
  return {
    google: settings.external.google === true, github: settings.external.github === true,
    email: settings.external.email === true, signup: settings.disable_signup !== true,
  }
}

// Do not expose provider/server error text, tokens, or account existence.
export function accountErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : ''
  switch (code) {
    case 'invalid_credentials': return 'Email or password is incorrect.'
    case 'email_not_confirmed': return 'Please confirm your email before signing in.'
    case 'weak_password': return 'Choose a stronger password and try again.'
    case 'same_password': return 'Choose a different password.'
    case 'provider_disabled': return 'This sign-in method has not been enabled yet.'
    case 'signup_disabled': return 'New account registration is currently unavailable.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many requests. Wait a moment and try again.'
    case 'otp_expired':
    case 'flow_state_not_found':
    case 'flow_state_expired':
    case 'bad_code_verifier':
    case 'pkce_code_verifier_not_found': return 'This sign-in or reset link has expired. Start again in the same browser.'
    default: return 'Unable to complete the request. Check your connection and try again.'
  }
}
