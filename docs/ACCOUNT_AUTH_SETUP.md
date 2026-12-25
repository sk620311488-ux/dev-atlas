# DevAtlas user accounts (web)

This feature signs the user into **DevAtlas**, not into a GitHub repository or a Supabase/Firebase project. Account sign-in is optional: the local-first guest workspace and its existing graphs remain available without an account.

## Owner configuration (existing DevAtlas project only)

Supabase project: `xakzdffhoysjycqjzmrz`. Do not reuse or change the Sudarshan project.

1. Open [Authentication → URL Configuration](https://supabase.com/dashboard/project/xakzdffhoysjycqjzmrz/auth/url-configuration). Set the DevAtlas production Site URL to `https://skdevforge.github.io/dev-atlas/` and add the same exact URL to Redirect URLs. If this project has another existing legitimate Site URL, preserve it until its effect has been reviewed; add the DevAtlas redirect URL first. For local development, optionally allowlist a specific local dev origin. Avoid broad wildcard redirects in production.
2. Open [Authentication → Sign In / Providers](https://supabase.com/dashboard/project/xakzdffhoysjycqjzmrz/auth/providers).
   - **Google:** enable/use a Google Web OAuth client for identity sign-in. Add `https://xakzdffhoysjycqjzmrz.supabase.co/auth/v1/callback` in Google's authorized redirect URIs. This is **additional to**, not a replacement for, the separate DevAtlas Firebase project authorization callback. Confirm the Google consent screen is available to the intended users.
   - **GitHub:** create a separate [GitHub OAuth App](https://github.com/settings/developers) named DevAtlas Sign In. Homepage: `https://skdevforge.github.io/dev-atlas/`. Authorization callback: `https://xakzdffhoysjycqjzmrz.supabase.co/auth/v1/callback`. Leave Device Flow disabled. Paste that app's Client ID and Client Secret into the GitHub provider configuration in Supabase Auth, enable it, and save. Do not replace the existing DevAtlas GitHub App used for repository access.
   - **Email:** enable email/password registration and keep email confirmation enabled. Supabase's built-in email delivery is limited to team member addresses and low rates; for distribution, configure and verify custom SMTP or a Send Email hook in Auth. Test verification and password reset with an authorized test account. Do not disable email confirmation just to work around delivery.
3. The app bundles only the publishable API key and uses Supabase JS with PKCE. OAuth credentials and any SMTP password belong only in their server-side provider configuration; never commit them or send them in chat.
4. Verify Google and GitHub login in a real browser, return to DevAtlas, confirm session survives refresh, sign out, and verify sign-up/verification/reset with an authorized test account. For PKCE, open email links in the browser where the request was made.

## Behavior and scope

- Users can open the account dialog from the website header or workspace topbar. When an unsigned-in visitor starts the first new repository, full-stack or provider graph in a browser tab, the graph-start dialog offers sign-in or full guest access. The choice to continue as guest is remembered only for that tab session; signed-in users and opening existing saved graphs do not need the prompt. Closing the prompt cancels the pending action. Email sign-in or guest mode resumes the pending in-memory operation; a social OAuth redirect restores only the graph tool destination (including direct Code Atlas GitHub import, Full-stack Atlas GitHub import or its backend connection panel), and files/repository or provider authorization may need to be selected again. No source files or provider tokens are stored for this continuation. Google, GitHub and email/password are supported. If a provider is disabled in Supabase, the button is disabled with a clear explanation. Registration, reset and cancellation are supported.
- The Supabase session is restored using the SDK and browser local storage. The app strips third-party provider access and refresh tokens before session storage. Sign-in requests basic identity scopes only; repository and project discovery still require separate, explicit authorization.
- Signing out affects the DevAtlas account on the current browser. It does not revoke repository authorization or delete local graphs and project data. Account switching does not isolate browser-local projects: use a separate browser profile on shared devices.
- No passwords, source files or graph contents are written to a custom database by this feature. There is no graph/account synchronization or cloud backup. This is web-only; the existing Windows installer, Electron connection vault and local MCP server are unchanged.
- This app uses a static GitHub Pages deployment. OAuth callbacks are received at its root URL, with Supabase JS handling PKCE exchange. Existing `oauth-callback.html` remains exclusively for repository/backend authorization.

## Verification

Run `npm ci`, `npm test`, `npm run build`, then `npx playwright install chromium` and `node scripts/smoke-account.mjs`. The smoke test uses mocked Auth endpoints, not actual accounts. It covers email/password, invalid credentials, signup, reset, PKCE social sign-in, restoration, sign-out, the disabled-provider state, guest access, graph prompt cancellation and continuation, signed-in bypass, OAuth return to the graph tool, and mobile layout. A real consent, email delivery and account sign-in test remains necessary.

Latest owner-confirmed configuration check: Google, GitHub and email enabled, signups enabled, email confirmation required. Both social providers start valid HTTP 302 redirects; completing real consent and email delivery remains untested.

References: [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [GitHub sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [Password auth](https://supabase.com/docs/guides/auth/passwords), [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
