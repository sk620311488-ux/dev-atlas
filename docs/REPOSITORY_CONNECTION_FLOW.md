# Repository connections and application layers

DevAtlas uses the same workspace on GitHub Pages, the terminal-hosted UI and Windows.

1. Open **Connections → Authorize GitHub**.
2. Choose Continue with GitHub when the owner has configured the registered GitHub App. The advanced section retains short-lived fine-grained tokens and desktop device authorization. See [OAuth owner setup](OAUTH_SETUP.md).
3. Explicitly authorize **repository discovery**. The token flow lists at most
   500 accessible repositories in up to five metadata requests; the desktop
   device flow lists repositories in the selected eligible installation. Search
   the list and choose a repository and branch.
4. Explicitly authorize **source import** for the selected repository. DevAtlas
   fetches supported source blobs for a pinned commit, checks blob hashes,
   resolves imports and analyzes source-supported architecture. It does not
   automatically download all private repositories. Scan limits apply and
   unsupported/oversized files are skipped.
5. The repository graph opens on **Modules**, aggregating every imported file and verified inter-module import. Use **All files** to see every imported file and import edge (including isolated files), or select a module for its files and direct external neighbours. Select a file for **File focus**, with incoming/outgoing links. Fit width and zoom work on desktop and mobile. The graph reflects the bounded snapshot only (up to 200 supported files); skipped files and unresolved imports are not fabricated. Explore the layer summary and file filters below. A file can have
   evidence for both layers; architecture classifications are path and
   analyzer heuristics, not a complete compiler or runtime trace.
6. Optionally select **Authorize Supabase** or **Authorize Firebase** within the
   repository architecture view. Choose a project after account authorization, or enter the project reference and scoped token from the advanced section. The project graph is displayed
   alongside the repository graph as an explicitly user-associated observation,
   not an asserted source-to-live-project binding. Supabase reads API-exposed
   schema metadata; Firebase reads project identity and state only. The
   providers can also be accessed independently from Connections.
7. Windows users may remember GitHub authorization with encrypted local storage and refresh on demand. Imported graph metadata is auto-saved (toggle in Saved graphs) and the latest snapshot reopens offline. Sign out & forget removes credentials, not saved graphs. The library retains up to 16 repository/branch snapshots; remove old items if full. Each only stores bounded metadata, never raw source. Explicit Export for MCP produces an unencrypted JSON snapshot; share only with trusted clients. Web and backend-provider sessions remain temporary.

No provider password, API key, service-role key, service account private key,
or token should be posted to chat, logs, screenshots, or committed to Git. The
web token is held in memory during the discovery/import session. Backend token
use is one-shot. Requests are GET-only and go directly to authorized provider
endpoints; browser CORS or provider permissions may reject them. No DevAtlas
authentication server is required. Real-account tests must use a disposable
test repository/project authorized by its owner, not production credentials.

## Theme

The topbar's Color theme control offers System, Light and Dark. System follows
the operating system color scheme and reacts to changes. Only the theme
preference is persisted. The public marketing landing page and intentionally
dark graph canvas keep their existing visual identity.

## Verification

Unit tests cover metadata-only discovery, pagination, scope format checks,
cancellation, bounded scanning and layer heuristics. Production browser smoke
covers the guided flow with synthetic GitHub/Supabase/Firebase responses, and
theme persistence/system changes. Windows packages the same renderer; real
provider permissions and physical-device behavior still need manual checks.
