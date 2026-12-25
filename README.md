# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a visual code-intelligence workspace for exploring repository architecture and understanding how files and modules connect. It combines a Blueprint-inspired graph explorer with a local MCP server that gives AI coding agents structured, evidence-backed access to a repository.

[Live demo](https://skdevforge.github.io/dev-atlas/) · [npm package](https://www.npmjs.com/package/@skdevforge/devatlas-cli) · [GitHub repository](https://github.com/skdevforge/dev-atlas) · [Issues](https://github.com/skdevforge/dev-atlas/issues)

## 🎬 DevAtlas in action

![DevAtlas desktop-size workspace demo: repository graph, full-stack architecture, Supabase metadata and MCP](public/demo/devatlas-ui-demo.gif)

*Real DevAtlas desktop-size browser screenshots, sample source analysis and a formatted response from the local MCP server. GitHub/Supabase provider responses are simulated; no private credentials or live database rows are shown.*

## Workspace navigation

- **Connections** is a primary navigation item for GitHub, Supabase, Firebase and MCP setup.
- **Code Atlas → Private GitHub repo** opens read-only authorized repository import directly.
- **Full-stack Atlas → GitHub repository** reuses that imported graph; **Connect backend** adds optional Supabase or Firebase metadata alongside local or GitHub source. These are user-associated observations, not proof of deployed project bindings.
- Switch between the three graph tools without starting the repository import again. Web authorization is session-scoped; leaving the graph tools clears it.
- Use the topbar **Dark / Light** button, **Auto** system theme and **Star on GitHub** link.

See [Repository connection flow](docs/REPOSITORY_CONNECTION_FLOW.md) for the permissions, graph bounds and desktop storage behavior.

## Optional DevAtlas account (web)

Sign in with Google, GitHub or email/password from the website or workspace. An account is optional; visitors can sign in or continue as a guest at the first graph creation in a browser tab. Code, projects and graphs still stay local. Provider setup, email confirmation, reset and live test prerequisites: [Account Auth setup](docs/ACCOUNT_AUTH_SETUP.md). Repository and backend authorization remains separate.

## Install

[Try in browser](https://skdevforge.github.io/dev-atlas/) · [Windows installer v0.3.7](https://github.com/skdevforge/dev-atlas/releases/tag/v0.3.7) · [Installation guide](docs/INSTALLATION.md) · [Release readiness](docs/RELEASE_READINESS.md) · [Connection workflow](docs/REPOSITORY_CONNECTION_FLOW.md) · [OAuth owner setup](docs/OAUTH_SETUP.md).

Node.js 22+ terminal option (local web workspace and 27-tool MCP server, not Electron):

```sh
npm install -g @skdevforge/devatlas-cli
devatlas web
```

The Windows v0.3.7 installer has passed CI installation and renderer smoke tests; verify its checksum and keep OS security enabled (the installer is unsigned). Web/CLI v0.3.7 includes the new workspace UI and 27-tool MCP server. [The public npm package](https://www.npmjs.com/package/@skdevforge/devatlas-cli) is live at v0.3.7. The [versioned GitHub Pages archive](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.7.tgz) remains an alternative; see [npm publishing](docs/NPM_PUBLISHING.md).

## Why DevAtlas?

Large codebases are difficult to understand through folders and text search alone. DevAtlas turns supported repository structure into an explorable model:

- Start with repository modules, then drill into nested folders and files.
- Explore a full-repository file graph as a separate view.
- Inspect incoming and outgoing verified dependencies.
- Follow cross-module connections with source-file and line evidence.
- Review potentially affected files using reverse traversal of verified imports.
- Keep unresolved imports and manifest-declared external packages separate from verified internal edges.

## Full-stack architecture and Git intelligence

The roadmap below describes the broader goals; bounded first slices of M27–M30 are implemented. See the individual guides for actual supported patterns and remaining acceptance gates.

- **Cross-layer graph:** connect frontend components and client calls to API routes/controllers, backend services, database clients/models/tables, SQL operations, and serverless or edge functions when source evidence supports the relationship.
- **Database and edge-function tracing:** identify likely SQL/ORM calls and the referenced database objects or edge functions, then show what the called function does by following its indexed code path. Dynamic dispatch, runtime-generated SQL, reflection, and indirect framework wiring must be labelled as unresolved or inferred rather than presented as verified.
- **Optional local Git history (M28 first slice):** explicit local capture records commits, changed paths/status, timestamps and observed refs in a bounded searchable timeline. Metadata stays local by default; retained patch bodies and continuous push monitoring remain planned.
- **Optional GitHub authorization:** users may authorize a GitHub account to discover and import repositories they can access, including private repositories, using least-privilege read access. Tokens remain protected locally and are never written to project files or logs.
- **Pre-push change-risk review (M30 first slice):** the opt-in local dry-run compares explicit commit hashes and builds bounded, evidence-linked potential impact from immutable commit trees. No hook, push, blocking, or source rewrite.

The goal is one evidence-backed view from UI interaction through API and backend logic to data storage, with a local history of how that architecture changes over time. Static analysis cannot always prove runtime behaviour; every edge must carry evidence and a confidence/status label.

## Local-first access — no mandatory sign-in

DevAtlas does not require a DevAtlas account to use its core features. Local repository import, visual graphs, local analysis, public GitHub import, and the local MCP server are designed to work without signing in. Private GitHub repositories may request GitHub authorization only when the user explicitly chooses that feature. Optional cloud sync may require an account; it must never gate local use. Local Git history and pre-push blocking are opt-in capabilities.

## AI agent integration: DevAtlas MCP

DevAtlas includes a local, read-only Model Context Protocol (MCP) server. MCP-compatible coding assistants can call DevAtlas tools against a repository on the developer's own machine. See the [official registry registration guide](docs/MCP_REGISTRY.md).

**MCP directory listings:** [Glama — DevAtlas](https://glama.ai/mcp/servers/skdevforge/dev-atlas) · [Official MCP Registry entry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.skdevforge%2Fdevatlas). Use the Glama listing to follow discovery and inspection status; install and run DevAtlas locally using the commands below. Glama-hosted deployment is not required for local use.

### Available tools (27)

| Tool | What the agent can do |
|---|---|
| `get_intelligence_capabilities` | Discover the shared intelligence schema, evidence statuses, interfaces, and no-mandatory-sign-in access policy |
| `get_repository_summary` | Read repository identity, index coverage, and graph counts |
| `refresh_repository_index` | Re-scan after local code changes |
| `search_code` | Search indexed files and extracted symbols |
| `get_symbol_context` | Find a symbol and inspect its file-level dependency context |
| `get_function_call_graph` | Build a separate function/method call graph without crowding the architecture graph |
| `analyze_function_impact` | Find direct and transitive callers of a selected function or method |
| `get_dependencies` | Read incoming, outgoing, and unresolved imports for a file |
| `analyze_impact` | Find potential dependants using reverse verified-import traversal |
| `list_modules` | List modules and verified cross-module relationships |
| `get_module` | Inspect a module and its files |
| `get_file` | Read a bounded source excerpt with line numbers |
| `get_full_stack_architecture` | Inspect the bounded current cross-layer graph |
| `get_git_change_timeline` | Inspect opt-in local commit timeline |
| `get_git_commit_context` | Match changed paths to the current architecture snapshot |
| `get_authorized_github_graph` | Read an explicitly configured authorized graph snapshot |
| `analyze_push_risk` | Analyze immutable commits as a local dry-run advisory |
| `list_backend_providers` | List optional backend provider capabilities |
| `evaluate_backend_connection` | Check provider readiness without accepting credentials |
| `trace_frontend_to_database` | Candidate client → route/Edge Function → handler/service → SQL paths |
| `explain_data_flow` | Ordered candidate steps and downstream context, with evidence |
| `get_api_backend_mapping` | Literal HTTP calls, route/handler candidates and unmatched calls |
| `analyze_sql_impact` | Potential upstream/downstream context for a single declared SQL table |
| `get_edge_function_context` | Local Edge Function invocations, entry handlers and data references |
| `get_commit_diff_summary` | Opt-in first-parent/root path/status metadata; no patch bodies |
| `get_cross_layer_impact` | Potential upstream affected nodes and downstream context |
| `compare_architecture_snapshots` | Opt-in immutable local commit architecture and verified import comparison |

The server uses the official MCP TypeScript server SDK and communicates over stdio. It does not require an API key or send repository source to a hosted AI service. The connected AI application still controls its own model and privacy settings.

### Requirements

- Node.js 20 or newer (Node.js 22 recommended)
- npm
- A local checkout of DevAtlas and the repository you want to inspect

### Install and run

From a DevAtlas checkout:

```bash
npm install
npm run mcp:start -- /absolute/path/to/your/repository
```

On Windows, use full paths with forward slashes or quote a normal Windows path:

```powershell
npm run mcp:start -- "D:\\Projects\\my-app"
```

The MCP process indexes the configured repository when it starts. After editing code, call `refresh_repository_index` to update the in-memory index.

### Connect an MCP client

Add a server entry to your MCP client's configuration. The exact configuration-file location depends on the client.

```json
{
  "mcpServers": {
    "devatlas": {
      "command": "node",
      "args": [
        "C:/path/to/dev-atlas/mcp-server/server.mjs",
        "C:/path/to/your/repository"
      ]
    }
  }
}
```

Replace both paths with paths on your own computer. Restart or reload the MCP client after saving the configuration.

To inspect the tools interactively:

```bash
npm run mcp:inspect -- /absolute/path/to/your/repository
```

See [MCP setup and tool reference](docs/MCP_AGENT_INTEGRATION.md) for details.

## What is implemented

| Area | Current implementation |
|---|---|
| Visual architecture | Progressive module/folder/file exploration and a separate full-repository graph |
| Dependency intelligence | Evidence-backed import relationships across Dart, Python, JavaScript, TypeScript, Java, Go, and Rust |
| Impact exploration | Direct and transitive potential dependants from verified imports |
| Symbol intelligence | First-pass declarations across seven languages; separate function call graph via MCP |
| External packages | Manifest-declared Dart, Python, JavaScript, Go, Rust, and Java dependencies, separate from internal imports |
| GitHub import in web app | Public repositories with seven-language source detection and GitHub rate-limit guidance |
| Agent integration | Local read-only MCP server over stdio |
| Workspace features | Project Hub, Atlas Graph, Knowledge Library, Technology Tracker, Timeline, backup and Storage Health |

## Analysis coverage and limitations

- Both the browser Code Atlas and local MCP scanner recognise Dart, Python, JavaScript, TypeScript, Java, Go, and Rust source files. Shared modular adapters in `src/lib/languages/adapters.mjs` are used by the browser and MCP server, avoiding a separate browser-only language implementation.
- Browser indexing supports up to 5,000 files, source files up to 2 MiB each, 100 MiB total source text per import, and 10,000 persisted symbols. The local MCP scanner retains its separate 20,000-file and 50,000-symbol limits.
- The MCP scanner indexes up to 20,000 supported files, reads source files up to 2 MiB each, and caps source text at 100 MiB per scan. Symbol extraction is capped at 50,000 declarations.
- Symbol and import extraction are heuristic first-pass analysis, not compiler-grade parsing. Complex syntax, dynamic imports, generated code, and some package layouts may be missed.
- A dependency is marked verified only when an explicit import/export/part directive resolves to another indexed source file. Unresolved imports are not promoted to verified edges.
- Reverse dependency traversal reports potential impact, not guaranteed runtime breakage.
- Function call relationships are a separate detailed graph. Unique-name matches are heuristic static candidates, not compiler- or runtime-proven calls; ambiguous and unindexed calls are surfaced as unresolved. Main architecture graph visibility is unchanged.
- External packages are inferred from supported manifests; a declaration does not prove a package is installed or used.
- The MCP server reads only the repository path explicitly supplied at launch. It does not scan the whole computer, follow directory symlinks, modify source files, or execute project code.
- The index is a point-in-time snapshot. Call `refresh_repository_index` after changing files.
- The browser app's localStorage index and the MCP server's in-memory local index are separate. The MCP server scans the configured local checkout; it does not read browser storage.
- Browser incremental caching currently reuses Dart/Python symbol and import metadata; the additional five language adapters are re-analysed locally on each browser import. Source text is not persisted.

## Web app development

Requirements: Node.js 22 and npm.

```bash
npm install
npm run dev
```

Run checks:

```bash
npm test
npm run typecheck
npm run build
```

## Privacy and safety

- MCP uses a local stdio process; source code is not uploaded by DevAtlas.
- No DevAtlas account is required for local repository analysis, local MCP tools, or public repository import. Optional account/provider authorization is requested only for explicitly selected account-dependent features.
- All MCP tools are read-only with respect to the repository. The refresh tool only updates the in-memory analysis snapshot.
- File reads are restricted to indexed source files inside the configured repository and are limited to a 200-line excerpt per request.
- Do not connect untrusted MCP clients to repositories containing secrets or sensitive data. Your MCP host may independently retain prompts and tool results.

## Windows desktop app

DevAtlas also ships as a Windows x64 desktop installer. The desktop build preserves the existing Electron packaging configuration. The local MCP server is currently run from a DevAtlas checkout with Node.js.

- [Download the latest Windows installer from GitHub Releases](https://github.com/skdevforge/dev-atlas/releases/latest)
- Build locally with `npm run desktop:build` after installing dependencies.
- A new package version on main triggers a Windows installer build, silent installation, packaged-renderer smoke test, and SHA-256 checksum. Only then does a separate publish job create the versioned GitHub Release. Existing tags and release assets are never overwritten; bump the version for a new release. Maintainers can also run **Actions → Windows Desktop Release** manually for an unreleased version from main.

**Desktop upgrade:** Version 0.3.0 serves the packaged app from a restricted local application origin rather than `file://`. Existing desktop browser-storage data from older releases is not automatically migrated across origins. Export a workspace backup in the old app and import it into the new app if needed. The web app continues to use its existing GitHub Pages origin. The installer is not code-signed.

## Documentation

- [MCP setup and tool reference](docs/MCP_AGENT_INTEGRATION.md)
- [Product scope](docs/PRODUCT_SCOPE.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture decisions](docs/architecture/DECISIONS.md)
- [M27–M30 implementation plan and safety gates](docs/architecture/M27-M30-IMPLEMENTATION-PLAN.md)
- [Contribution guide](CONTRIBUTING.md)
- [Project status](PROJECT_STATUS.md)
- [Development log](docs/DEVELOPMENT_LOG.md)

## License

DevAtlas is licensed under the [MIT License](LICENSE).


## Mobile and tablet layout

The Code Atlas import controls, repository status, module explorer, and inspector adapt to narrow screens. The full repository graph remains an independently scrollable canvas so dense file relationships can be explored without shrinking every node. GitHub API rate-limit responses are shown with a retry/folder-import recovery message.

The browser repository importer and local MCP scanner share modular adapters for Dart, Python, JavaScript, TypeScript, Java, Go, and Rust. The adapters are heuristic first-pass analysis, not compiler-grade parsers.


## Full-stack Atlas (M27 first slice)

Select a local folder in the separate Full-stack Atlas workspace to inspect inferred API → route → handler → service → SQL-object relationships, with source-line evidence and bounded exploration. The local MCP server exposes the same analyzer through `get_full_stack_architecture` without accepting source in tool arguments. Optional Supabase/Firebase metadata access is a separately consented local CLI operation; it is off by default. See [the first-slice guide](docs/architecture/M27-FIRST-SLICE.md) for supported patterns, configuration and limitations.

## Git History (M28 first slice)

Use the opt-in local capture CLI to record commit metadata and changed-file status into a private directory outside the checkout. Open the generated JSON snapshot in the **Git History** workspace. Local MCP exposes a bounded timeline and current M27 path context when explicitly enabled. See the [M28 capture, retention, export and purge guide](docs/architecture/M28-FIRST-SLICE.md). Local observations are not a verified remote push log.

## Authorized GitHub (M29 first slice)

Optional local GitHub App device flow supports selected read-only repository discovery and a pinned-commit metadata graph export. The desktop **Connections → Authorize GitHub** screen includes real device authorization, eligible installation/repository selection and local graph import; the web viewer imports a selected repository with a fine-grained PAT or opens explicit graph files. MCP can read an explicitly configured snapshot. No raw credentials or source bodies are exported. A user-owned GitHub App client ID is required for device flow; the token fallback works without an app registration. The configured GitHub App has been used to import the public DevAtlas repository; real private-repository authorization and a Windows restart/refresh are still manual verification steps. See [M29 setup and limitations](docs/architecture/M29-FIRST-SLICE.md).

## Backend Access

The **Connections** screen offers separate Authorize Supabase and Authorize Firebase buttons. After explicit consent and a successful provider response, Supabase shows an API-exposed object/column graph; Firebase shows the observed project ID and state only, not collections or database relationships. The Windows desktop provider screen accepts a scoped Supabase Management API access token or short-lived Firebase read-only OAuth access token for an explicitly selected project. It makes one metadata-only request and discards the token; no token or metadata is persisted automatically. This is provider-token authentication, not a full OAuth sign-in. The web app also offers a one-shot scoped token form that calls the fixed provider API directly, where CORS permits; use the desktop/CLI if the provider blocks browser requests. Full provider OAuth requires separately registered clients and a secure callback/token exchange; app secrets are not embedded in the desktop client.

## Pre-push Risk (M30 first slice)

Run the local manual advisory before a push and open the JSON in **Pre-push Risk**. The tool compares the explicit old and new commit hashes, reports changed paths and potential upstream/downstream relationships, and is always advisory. Optional MCP exposes `analyze_push_risk`. See [M30 usage, safety and limits](docs/architecture/M30-FIRST-SLICE.md). Automatic hooks and blocking are not implemented.

## Unified DevAtlas MCP intelligence (M31)

The local MCP server now registers **27 tools**, including every named M31 roadmap tool: frontend-to-database tracing, data-flow explanation, API/backend mapping, SQL impact, Edge Function context, commit diff summaries, cross-layer impact, architecture snapshot comparisons, Git timeline and pre-push advisory. The eight new tools have versioned evidence envelopes. See [complete tool reference](docs/MCP_AGENT_INTEGRATION.md) and [M31 contract](docs/architecture/M31-INTELLIGENCE-CONTRACT.md).

Local core queries require no account. Commit tools require explicit `DEVATLAS_GIT_HISTORY=1` and local immutable commit hashes. Results are bounded and static; dynamic runtime dispatch, broader framework support, live GitHub discovery/import through MCP and multi-client manual validation remain incomplete.

### Desktop download and DevAtlas waitlist

The web footer links to the Windows installer and offers an optional launch-update email waitlist. Emails are stored in an isolated Supabase waitlist table, not in the local workspace. Email verification and sending/unsubscribe configuration are still pending; no emails are sent automatically. See [waitlist implementation and privacy constraints](backend/devatlas-waitlist/README.md).
