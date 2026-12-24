# Provider account authorization (owner setup)

DevAtlas has a primary account-authorization control for GitHub, Supabase and
Firebase and a collapsed advanced token fallback. Account authorization is
**disabled until an owner registers the OAuth applications, reviews their
permissions, and enables each provider**. This is not DevAtlas workspace login:
no DevAtlas password or account database is created.

The shared callback for each provider is exactly:

    https://skdevforge.github.io/dev-atlas/oauth-callback.html

The existing DevAtlas waitlist Supabase project hosts a separate stateless
function named `devatlas-oauth`. No database, Auth configuration, or waitlist
settings are changed. The function exchanges one-use authorization codes and
does not store codes, access tokens or refresh tokens on the server. Windows can explicitly opt into remembered GitHub authorization: the broker returns a bounded, rotating GitHub refresh grant only for that desktop flow. It accepts only fixed
provider destinations and PKCE-bound codes, strips refresh tokens for the browser and other providers, and rejects
unscoped or broader-than-required grants. Web tokens expire locally after at most 15 minutes. Windows GitHub remembered grants use DPAPI-encrypted local storage and rotate when needed (provider access expiry up to eight hours, refresh expiry up to six months); sign-out deletes the local grant. Browser and backend-provider tokens remain session-only; the code exchange necessarily passes through the
DevAtlas function over HTTPS. Provider API reads go directly from browser or
desktop to provider. Local CLI-hosted web keeps the advanced fallback.

## One-time registration (owner only; no passwords or secrets in chat)

1. [GitHub App registration](https://github.com/settings/apps/new): name
   DevAtlas, homepage on GitHub Pages, callback above; disable webhooks,
   enable expiring user access tokens and optionally device flow. Repository
   permissions **Contents read** and **Metadata read only**; no other
   permissions. Public distribution needs installation availability for
   other users. Users install the GitHub App on the repositories they want.
   Use the public Client ID, generated client secret and app slug.
2. [Supabase organization OAuth Apps](https://supabase.com/dashboard):
   register an integration, not an Auth login provider. Enable scoped
   access and only **database:read**, **projects:read**. If scoped access is
   unavailable, leave this integration disabled (no broad legacy fallback).
   Set the exact callback URL. See the
   [provider docs](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration).
3. [Google OAuth credentials](https://console.cloud.google.com/apis/credentials):
   enable Firebase Management API, set up Google Auth consent for DevAtlas,
   create a **Web application** OAuth client with the same callback and
   request only `https://www.googleapis.com/auth/firebase.readonly`.
   Initially use authorized test users; complete any required verification
   before public distribution. No billing or unrelated APIs are needed for
   this metadata feature. Firebase project identity/state only, not Firestore.

Set the following **Edge Function secrets in the existing DevAtlas project
dashboard** (not in source code, GitHub, Vite variables, or chat):

| Provider | Required environment names |
|---|---|
| GitHub | `DEVATLAS_OAUTH_GITHUB_CLIENT_ID`, `DEVATLAS_OAUTH_GITHUB_CLIENT_SECRET`, `DEVATLAS_OAUTH_GITHUB_ENABLED` |
| Supabase | `DEVATLAS_OAUTH_SUPABASE_CLIENT_ID`, `DEVATLAS_OAUTH_SUPABASE_CLIENT_SECRET`, `DEVATLAS_OAUTH_SUPABASE_ENABLED` |
| Firebase | `DEVATLAS_OAUTH_FIREBASE_CLIENT_ID`, `DEVATLAS_OAUTH_FIREBASE_CLIENT_SECRET`, `DEVATLAS_OAUTH_FIREBASE_ENABLED` |

Set ENABLED to `true` only after registering the matching app and checking
its scopes. Optional `DEVATLAS_OAUTH_GITHUB_APP_SLUG` adds a validated install
link. Unconfigured providers remain unavailable. The public GET config endpoint
returns public client IDs/install links only, never secrets. No rebuild is
needed when enabling providers. The POST exchange function intentionally has
no workspace JWT: the provider verifies one-use codes plus PKCE. Review
deployment protections and provider rate limits before enabling in production.

## Security and verification

- Web uses popup + same-origin BroadcastChannel with random per-attempt state,
  S256 PKCE and a three-minute timeout. Callback immediately removes code/state
  from browser history; it never receives access tokens.
- Windows launches the default system browser, then accepts only the matching
  nonce/callback on an ephemeral loopback port. No embedded credential form.
  Main process makes metadata requests to avoid browser CORS.
- GitHub checks the installed app has exactly Contents and Metadata read
  permissions and imports only from an eligible installation after explicit
  repository selection/source consent.
- Supabase/Firebase list project metadata and require explicit project
  selection/read consent. Browser CORS can block requests; Windows fallback.
- Tests use synthetic providers including rejection and scope validation.
  Actual provider registration, approval, live-account login and real physical
  device behavior need owner testing. Never share token or secret in chat.

## Windows remembered authorization

Select **Keep me signed in on this Windows device** before Continue with GitHub. The Windows main process owns the rotating grant; no token is passed to the renderer or MCP. If secure storage is unavailable the app will not write plaintext. Sign out & forget removes the local grant; revoke authorization separately in GitHub. Provider revocation, expired refresh grants, account changes and network errors can require reconnection. No new provider secret names are required. Supabase/Firebase remain session-only.
