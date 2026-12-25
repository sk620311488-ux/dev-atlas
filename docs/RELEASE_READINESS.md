# DevAtlas 0.3.7 — release readiness

The v0.3.7 Windows release brings the current web workspace, optional DevAtlas account/guest flow, unified connections and real demo assets to the installed app. It retains Windows DPAPI-encrypted remembered GitHub authorization, local graph snapshots and guided MCP configuration. On 2026-12-25, [Windows CI](https://github.com/skdevforge/dev-atlas/actions/runs/51788559934) built, installed, smoked, published and re-downloaded the v0.3.7 installer, verifying its checksum. The unsigned installer still requires real-hardware/manual provider testing. The prior release added a repository-wide module and all-file graph for authorized GitHub snapshots, with verified import edges, zoom, responsive canvas and file focus. The preceding release added provider-account OAuth implementation with an explicit owner-configuration gate, advanced token fallback and improved dark-mode authorization contrast. Existing guided discovery, graph and theme features remain. Web,
local terminal and packaged Windows use the same production React workspace.
New workspaces start empty; existing workspace records remain intact.

## Workspace UX
- Four primary destinations: Overview, Projects, Code Atlas, Full-stack Atlas.
- Eight additional tools grouped within More tools. Mobile navigation collapses
  after choosing a destination; the desktop sidebar remains available.
- Backup and restore live under Storage & backup. Public downloads and waitlist
  remain on the product landing page, not repeated inside the workspace.
- Local Code Atlas and Full-stack Atlas views retain their analysis during
  navigation; Full-stack analysis itself is session-only (reload requires another
  import). Provider screens unmount on navigation and remain optional.
- One Connections hub presents GitHub, Supabase and Firebase with separate
  Authorize buttons. GitHub supports device flow on desktop and scoped token
  discovery and selected repository import on web or desktop. Supabase/Firebase use scoped one-shot tokens;
  the graph is generated only after a successful read-only provider response.
  Returning to the hub clears the graph and connection. Firebase graph is
  project metadata, not a Firestore schema. See [connection flow](REPOSITORY_CONNECTION_FLOW.md).
- Multilingual Code Atlas relationships are persisted only with a matching
  repository index generation; older incomplete caches ask for a rescan.
- Invalid records pause automatic writes rather than silently dropping data.
  Use a known-good backup to restore; do not overwrite the original without
  reviewing it.

## Verification and limitations

| Area | Automated coverage / release gate | Remaining real-world verification |
|---|---|---|
| Shared workspace | Production Chromium smoke: desktop and mobile viewport, navigation, projects, modal, reload, storage preservation | Real phone touch / browser; actual Windows hardware, high DPI |
| Projects, knowledge, timeline, storage | Unit tests for valid and corrupted records, backup validation and restore | Back up valuable workspace first and verify restore in a separate profile |
| Code Atlas | Local fixture import, multilingual relationship snapshot, symbol/dependency unit tests | Large and mixed framework repositories; dynamic/alias imports are not guaranteed; analysis limits apply |
| Full-stack Atlas | Worker analysis fixture and layer path UI; static analyzer and MCP query tests | Real React/Flutter + API + SQL repo, dynamic routing, authentication and SDK patterns; inferred relationships are advisory |
| Git History / Pre-push Risk | Local fixtures and report validation; installed renderer navigation | Test actual repo with several commits and a staged change; advisory does not block pushes |
| GitHub public import | Mocked API behavior, import limits and parsing | Real repo subject to GitHub API availability/rate limits |
| Authorized GitHub | Mocked device flow, consent/validation and browser graph import with synthetic API responses; desktop bridge smoke | Owner screenshot confirmed live OAuth account login, public repository discovery and graph import on 2026-12-24; private-repo and Windows live-account verification remain |
| Supabase / Firebase | Mocked provider authorization and read-only metadata, browser graph selection and credential discard | Live authorized project, scoped credentials, network/CORS; no database rows or modification |
| MCP / CLI | Protocol/tool, input/limits, read-only fixtures; fresh CLI archive install and command smoke | Test a preferred MCP client against a real repo |
| Waitlist | Local input and request-handling tests | One consented real submission and email delivery/notification workflow; not an account login |
| Windows installer | CI builds x64 NSIS installer, installs to temporary directory and launches packaged renderer, checks all 12 navigation destinations, three authorization forms and bridge; SHA-256 verified before publication | Actual Windows PC and SmartScreen behavior; unsigned installer |
 
Passing automated checks does not certify that all language patterns, providers,
or machine configurations work. For distribution, use a small open source
test repo first, then your own repo in a separate test workspace. Never use
production database credentials for a first test. No paid hosting or code
signing introduced. Existing releases are not replaced.

## Post-release audit (2026-12-23)

The deployed DevAtlas waitlist's isolated Supabase table has RLS enabled,
anonymous SELECT/INSERT and RPC execution denied, and the server role is
permitted to execute its signup RPC. Its Edge Function is active with JWT
verification enabled. This verifies the deployed access controls, not email
delivery. Email confirmation, unsubscribe and updates must remain inactive
until a legitimate verified sender and tested consent flow exist. No changes
were made to the shared Supabase Auth configuration or other product tables.

The public repository and immutable Windows release are available. See
[code signing readiness](CODE_SIGNING.md) for the independent published
installer checksum/signature verifier and the conditions to enable a future
trusted signing process. The currently released installer is unsigned.

## OAuth activation gate

The primary buttons stay disabled until the corresponding registered provider is enabled in the isolated OAuth function. Mocked tests are not real-provider sign-in certification. See [owner setup](OAUTH_SETUP.md).

Windows remembered authorization uses GitHub rotating grants and opt-in local encryption. Automated tests use synthetic grants; live refresh/restart with a real Windows PC/account remains a required manual check. Browser and Supabase/Firebase authentication remain one-shot. The MCP wizard copies configurations, never edits a client.
