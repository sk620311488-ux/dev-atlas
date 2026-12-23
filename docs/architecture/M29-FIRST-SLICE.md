# M29 — Optional GitHub authorization (first implementation slice)

M29 is a separate local GitHub App device-flow import. It is not mandatory sign-in and does not change the public repository importer. No actual GitHub App has been registered or authorized by this implementation; the device-flow and API integration are tested against mocked GitHub responses. A real user-owned app and authorized installation are necessary for a live smoke test.

## Configure a GitHub App

Use the official [GitHub App device authorization guide](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) to register your own app, enable device flow and expiring user access tokens, specify repository Contents read and Metadata read only, and avoid account permissions, webhook and write access. Install the app on selected repositories you are authorized to inspect. The app client ID is public; no client secret, personal access token or private key is required by this CLI. GitHub may require organization or repository owner approval.

DevAtlas checks the installation's reported permissions and rejects any installation whose permission map is not exactly Contents read and Metadata read. The GitHub permission screen is also authoritative for any account permissions not shown by that map; review and decline extra permissions. Do not use a classic OAuth app with the broad repo scope.

## Desktop device authorization and import

In the Windows desktop **Authorized GitHub** screen, enter the public client ID of the read-only GitHub App you registered. Choose consent, click **Sign in with GitHub**, open the fixed verification page in your system browser, and enter the displayed one-time code. Review the provider's permissions. After GitHub authorization, choose an eligible installation, repository and branch, explicitly consent to reading source, and import the graph. The Windows bridge exposes only status and metadata, not credentials. Disconnect or leave the screen to clear the local session; separately clear the imported graph if you no longer need it. The web build supports direct read-only fine-grained PAT import and local graph file import; provider OAuth exchange remains desktop-only until a secure registered web callback is configured.

## Local CLI device authorization and import

Run from the DevAtlas source checkout in an interactive terminal:

```sh
node mcp-server/github-authorized-cli.mjs APP_CLIENT_ID "ABSOLUTE_NEW_GRAPH.json" --consent
```

Use only an existing private folder for the new graph file; existing files cannot be overwritten.

1. The local process displays GitHub's fixed verification URL and one-time user code. Open GitHub yourself, verify the app and consent screen, and enter the code. Never paste the code or tokens into chat.
2. The local process displays the authenticated account and eligible read-only installations. Select the installation you authorized.
3. Select a repository from the authorized list and optionally a branch. Review the account, exact repository, branch and output path and type the repository name to confirm the source read.
4. The importer pins the selected branch to an immutable commit/tree, reads supported regular source files under bounded limits, analyzes them using DevAtlas's shared import and M27 analyzers, and exports a metadata-only graph file.
5. Open it in **Authorized GitHub → Open authorized graph**. Filter files and traverse import and inferred cross-layer relationships. The viewer has no live session and does not persist the graph in browser localStorage.

The graph is sensitive even without source bodies: paths, source-derived labels and relationships may reveal private repository information. Do not publish it unintentionally. The source is held transiently for analysis, not exported. The token expires and is held in memory by the CLI session only; refresh tokens are not used or saved. On completion, cancellation or failure, the process disconnects locally. This is not remote revocation: use GitHub's authorized applications settings to revoke provider access if desired. Start a fresh session to switch accounts or retry expired/revoked authorization.

## MCP (optional, explicit local configuration)

Configure `DEVATLAS_AUTHORIZED_GITHUB=1` and `DEVATLAS_AUTHORIZED_GITHUB_SNAPSHOT` as the exact absolute local graph JSON file path in the local MCP process environment. Query `get_authorized_github_graph` with optional `limit` (1–200). This reads and validates only the configured graph, filters relationships to returned nodes/files, and does not authenticate with GitHub. The MCP host may retain tool results, so enable only for a trusted host. No credentials or caller-supplied file paths are accepted.

## Limits and acceptance

- One explicitly selected installation/repository/branch per import; discovery up to 100 installations and 200 repository entries; 250 API GET requests per session.
- Up to 200 supported regular source/manifest files, 512 KiB per file, 10 MiB source, 3,000 architecture nodes, 4,000 edges per edge collection, 8 MiB graph export. Large, hidden and common credential/build paths are skipped; symlinks and submodules are not followed. Binary or invalid UTF-8 files are skipped. Blob SHA and size are checked. Truncated GitHub trees and unexpected failures fail closed.
- Fixed HTTPS hosts and endpoints, bounded response streams, no redirects, no write API requests, no GitHub credential persistence. Device tokens must be expiring GitHub App user tokens; denial, expiry, cancellation, rate limits and provider revocation errors are handled. Source metadata is not automatically sent to MCP.
- Graph coverage is limited to the supported source patterns; full-stack edges are inferred, not runtime proof. Public URL import remains unauthenticated. The installed desktop supports direct authorization and graph import via a narrow fixed IPC interface; browser supports graph exports and the CLI remains available.
- Live GitHub authorization/revocation remains pending; mocked desktop lifecycle tests and packaged startup checks do not substitute for provider authorization. No real private repository was accessed, no app credentials were created, and no repository permission or provider setting was changed in implementation tests.

See the [authorization design and threat model](M29-AUTHORIZATION-DESIGN.md).
