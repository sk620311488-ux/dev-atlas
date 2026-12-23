# DevAtlas — Project Status

**Last updated:** 2026-12-21  
**Current phase:** M26 — Shared multilingual browser and MCP adapters  
**Published release:** [v0.2.0 — Windows x64 installer](https://github.com/sk620311488-ux/dev-atlas/releases/tag/v0.2.0)  
**Repository:** Public, MIT licensed  
**Default branch:** `main` (M25 integration merged)

## Product summary

DevAtlas is a local-first visual code-intelligence workspace. Its web app provides a progressive module/folder/file explorer and a separate full-repository graph. Its local MCP server gives compatible AI coding agents read-only, evidence-backed access to repository structure, dependencies, symbols, and function-call candidates.

## Implemented capabilities

- Project Hub, workspace backup/restore, Atlas Graph, Knowledge Library, Technology Tracker, Timeline, and Storage Health.
- Code Atlas repository import and module-first progressive navigation.
- Separate Full Repository Graph view; it does not replace the progressive explorer.
- Public GitHub repository import in the web app, now supporting Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- Shared modular language adapters in src/lib/languages/adapters.mjs, used by browser Code Atlas and the MCP server.
- Browser symbol extraction and verified import analysis for the seven supported languages; declared package inventory from Dart/Python, npm, Go, Cargo, Maven, and Gradle manifests.
- MCP tools: `get_repository_summary`, `refresh_repository_index`, `search_code`, `get_symbol_context`, `get_dependencies`, `analyze_impact`, `list_modules`, `get_module`, `get_file`, `get_function_call_graph`, and `analyze_function_impact`.
- Function/method call graph is separate from the main architecture graph, preserving its visibility and layout.

## MCP scan limits and evidence

- Up to 20,000 supported source/manifest files per scan.
- Up to 2 MiB per source file and 100 MiB of source text per scan.
- MCP symbol extraction is capped at 50,000 symbols and enforces the cap during extraction.
- Browser-persisted symbol metadata keeps a separate 10,000-symbol cap to reduce localStorage quota failures.
- JS/TS relative paths are normalized and commented-out imports are ignored.
- Java resolution recognises detected Maven/Gradle source roots.
- Go support includes grouped imports, nested go.mod roots, and edges to every indexed file in the imported package.
- Dependency edges are only created for explicit imports that resolve to indexed source files. Unresolved imports remain separate.
- Function-call edges are heuristic unique-name candidates, not compiler- or runtime-proven relationships. Ambiguous and unindexed calls are returned as unresolved.
- All MCP tools are read-only with respect to repository files. Source is read locally from the explicitly configured repository path and is not uploaded by DevAtlas.

## Verification

| Scope | Result |
|---|---|
| M24 multi-language hardening | 98/98 tests passed; TypeScript check and production build passed — [run #50716350259](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50716350259) |
| M26 shared multilingual browser/MCP adapters | 113/113 tests passed; TypeScript check and production build passed — [run #50801791409](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50801791409) |
| M25 function-call MCP | 106/106 tests passed; TypeScript check and production build passed — [run #50717584037](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717584037) |
| MCP stdio protocol | Automated initialize, tools/list, and get_file smoke test passed in CI |
| Main branch integration | 106/106 tests, TypeScript check, and production build passed — [run #50717809369](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809369) |
| External MCP host configuration | Not manually exercised with a specific host yet |
| Browser/mobile/keyboard/screen-reader workflows | Manual verification still required |

## Release and deployment

- v0.2.0 is published as a full GitHub Release with the Windows x64 installer: [DevAtlas.Setup.0.2.0.exe](https://github.com/sk620311488-ux/dev-atlas/releases/download/v0.2.0/DevAtlas.Setup.0.2.0.exe).
- The existing Electron desktop packaging configuration is preserved.
- GitHub Pages deployment from `main` completed successfully — [run #50717809365](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809365).
- The main-branch build completed successfully — [run #50717809369](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809369).

## Known limitations

- The language adapters are heuristic first-pass analysis, not full compiler ASTs.
- JS/TS multiline imports, Java wildcard imports, complex Go build constraints, and Rust use trees are not fully parsed.
- Browser incremental caching currently covers Dart/Python only; JavaScript, TypeScript, Java, Go, and Rust are re-analysed locally on each browser import.
- External manifest extraction is first-pass and does not resolve workspace inheritance, version catalogs, conditional dependencies, or lockfile-resolved versions.
- Function call analysis cannot reliably resolve dynamic dispatch, reflection, aliases, callbacks, overloads, macros, or generated code.
- Manual real-repository browser testing and host-specific MCP client testing remain outstanding.

## Next steps

1. Complete manual browser testing with real Flutter and Python repositories.
2. Check the installed Windows app on a desktop environment.
3. Connect one supported MCP host manually and verify the tools in that host.
4. Complete keyboard, screen-reader, and responsive-layout review.


## Responsive layout follow-up

- Added a 760px tablet/mobile breakpoint for Code Atlas and the workspace overview.
- GitHub import inputs and folder/file actions now stack and wrap instead of forcing a wide three-column row.
- Stats cards collapse at narrow widths; graph canvases retain intentional internal scrolling while the page itself stays within the viewport.
- Updated the sidebar version label to match the published v0.2.0 package.
- GitHub HTTP 403/429 responses now explain rate limiting and provide a folder-import fallback.
- Browser GitHub import remains Dart/Python only; additional language adapters are currently MCP-only.


## Final verification — responsive v0.2.0 refresh

- PR #19 merged to `main` as `cb3dc40eef33a5dffe00d0f495270072985b4a29`.
- PR #19 CI passed: unit tests, TypeScript check, and production build — [run #50798979558](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50798979558).
- Main build passed — [run #50799313357](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313357).
- GitHub Pages deployment passed — [run #50799313355](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313355).
- Windows installer rebuilt and the previous v0.2.0 release/tag was replaced after tests and packaging succeeded — [run #50799313259](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313259).
- Phone viewport smoke test at 390px: no page-level horizontal overflow; import fields stack, mobile navigation opens, and sidebar shows v0.2.0.
- Physical-device visual, keyboard, and screen-reader verification remains pending.


## M26 — Shared multilingual browser and MCP adapters (automated CI passed)

- Added a shared adapter registry in src/lib/languages/adapters.mjs for Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- Kept mcp-server/languageSupport.mjs as a compatibility re-export, so MCP tools and browser Code Atlas consume the same adapter implementation.
- Expanded browser repository indexing and public GitHub import to recognise all seven source languages and common ecosystem manifests.
- Connected additional language declaration extraction and conservative verified dependency edges to browser Code Atlas.
- Added first-pass package inventory parsing for npm, Go modules, Cargo, Maven, and Gradle alongside Dart/Python manifests.
- Improved missing-branch and rate-limit error messages; added regression tests for multilingual indexing, declarations, imports, manifests, and GitHub default-branch selection.
- Browser caps: 5,000 indexed files, 2 MiB per source file, 100 MiB source text per import, and 10,000 persisted symbols. Existing MCP caps remain 20,000 files and 50,000 symbols.
- Browser incremental symbol/import caching remains Dart/Python only; additional languages are locally re-analysed on each import. Source text is not persisted or uploaded.
- Automated CI passed: 113/113 tests, TypeScript check, and production build (run #50801791409).
- Manual browser verification against real mixed-language repositories remains pending.


## Proposed next product direction (planning only; not implemented)

The next roadmap proposal is to extend DevAtlas from repository-level dependencies into evidence-backed full-stack tracing:

- Connect frontend components and API calls to backend routes/controllers, services, SQL/ORM operations, database models/tables, and edge/serverless functions.
- Add an optional local Git history timeline recording commit metadata, changed files, diffs, and timestamps, with configurable retention and local-only storage by default.
- Add optional least-privilege GitHub authorization for graph import, including private repositories the user can access.
- Add an opt-in pre-push risk report that flags potentially affected cross-layer components and data operations.

M27 and M28 first slices are merged. M29 implements optional GitHub App device authorization and local metadata graph export, with live provider verification pending. M30 adds a non-blocking local pre-push dry-run; patch retention and automatic hooks remain planned. Any future relationship must carry source evidence and confidence labels; static analysis cannot guarantee runtime behaviour. Local history and GitHub authorization require explicit consent, secure credential handling, and user-controlled retention/revocation.


## Documentation-first implementation sequence

- Added [M27–M30 Implementation Plan](docs/architecture/M27-M30-IMPLEMENTATION-PLAN.md) before starting the next feature implementation.
- The plan defines the no-mandatory-sign-in and local-first invariants, conservative evidence rules, milestone dependencies, first vertical slice, test fixtures, acceptance gates, and rollback-safe delivery process.
- M27–M30 now have first implementation slices; remaining acceptance gates are tracked separately.

## M27 — Full-stack architecture (first implementation slice)

- Shared bounded source analyzer and separate local browser/desktop architecture relationship explorer.
- MCP query backed by the existing local repository snapshot, with SQL coverage and inferred source-supported relationships.
- Optional metadata-only Supabase and Firebase CLI adapters, disabled by default. No live backend credentials are accepted by MCP or the browser.
- See [M27 first slice](docs/architecture/M27-FIRST-SLICE.md) for supported patterns, consent controls, tests and remaining release gates. This is not the complete M27 roadmap.

## M28 — Local Git history (first implementation slice)

- Explicit read-only local capture, metadata-only retained observations, bounded count/age/size, private store, export and purge.
- Git History snapshot viewer with commit search, changed-file status and reference observation comparison.
- Opt-in MCP history and current M27 changed-path context; no arbitrary paths, patches, Git writes or remote push claims.
- [M28 first-slice documentation](docs/architecture/M28-FIRST-SLICE.md). Continuous observation, patch retention, advanced redaction and historical graph reconstruction remain future work.

## M29 — Optional GitHub authorization (first implementation slice)

- Local read-only GitHub App device flow, explicit account/repository/branch confirmation and pinned source graph export.
- Separate authorized graph viewer and opt-in local MCP snapshot query; no raw tokens or source export.
- [M29 setup and limitations](docs/architecture/M29-FIRST-SLICE.md) and [threat model](docs/architecture/M29-AUTHORIZATION-DESIGN.md). Live provider authorization/revocation requires a separately registered user-owned app and remains unverified.

## M30 — Optional pre-push risk advisory (first implementation slice)

- Local manual dry-run using explicit old and new Git commit hashes; no remote actions or writes.
- Commit-pinned target and baseline graphs, changed paths, inferred cross-layer evidence, upstream impact/downstream context, and unresolved/partial flags.
- Local JSON viewer and opt-in MCP tool. [M30 guide](docs/architecture/M30-FIRST-SLICE.md). Automatic hooks and blocking remain unimplemented.

## M31 — Shared intelligence foundation and named MCP tools

- Added `src/lib/intelligence/contracts.mjs` with versioned analysis envelopes and validated evidence records (repository-relative paths, line ranges, analysis method, and verified/inferred/unresolved/runtime-observed statuses).
- Added `src/lib/intelligence/accessPolicy.mjs` to make feature authentication and consent requirements explicit and testable.
- Added the read-only MCP tool `get_intelligence_capabilities` so clients can discover the shared schema and access policy.
- DevAtlas sign-in is not mandatory for local repository analysis, visual/local workflows, local MCP tools, or public GitHub import. Private GitHub access requires GitHub authorization only when explicitly requested. Optional cloud sync may require an account. Local Git history and pre-push blocking require opt-in.
- Existing MCP tool result shapes remain unchanged for compatibility; the eight new named cross-layer/commit query tools use versioned envelopes. Broader framework-level tracing and complete analyzer migration are still incomplete.
- Unit and stdio protocol tests cover the new query tools, including local Git opt-in and commit comparison.
- Design record: [M31 intelligence contract](docs/architecture/M31-INTELLIGENCE-CONTRACT.md).

## Unified MCP intelligence implementation

27 registered tools, including all ten named M31 roadmap tools. The new six architecture queries use the shared full-stack analyzer, including literal Supabase Edge Function/SQL references in JS/TS and Dart. Two new opt-in Git queries summarize first-parent/root changes and compare bounded immutable commit architectures. See [tool reference](docs/MCP_AGENT_INTEGRATION.md). Optional live GitHub discovery/import through MCP, cross-framework/runtime tracing and manual IDE integration verification remain future work.

## v0.3.0 release hardening

- Relative production asset paths support both GitHub Pages and the packaged Electron renderer. The desktop uses a restricted standard, secure application origin, serving only the packaged index and generated assets, with sandbox and context isolation unchanged.
- Windows release CI installs the generated installer in an isolated runner, verifies renderer CSS, local storage and core navigation using a temporary smoke-test profile, retains the installer and checksum, and only then publishes a new version. Existing release tags/assets are never deleted or rewritten.
- The desktop storage origin changed; existing users should export/import their workspace backup. The local MCP and optional CLI operations still run from a Node.js checkout. No code signing or live GitHub device authorization is claimed.

## Desktop provider connection screens

- Actual optional GitHub App device authorization in **Authorized GitHub**: public client-ID entry, user code and official verification page, authorized installation/repository selection, branch confirmation, in-memory graph and disconnect. Access tokens stay in the main-process session; leaving the view cancels and disconnects.
- **Backend Access** supports one explicit scoped-token metadata read for Supabase/Firebase; no token persistence, writes or data rows. Provider OAuth with confidential app secrets is not embedded. Browser remains local snapshot/CLI-only for credentials.
- Restricted preload and IPC bound to the packaged main frame. Mocked connection and cancellation tests; Windows smoke tests open both provider screens and verify the main-process bridge. Neither a registered shared GitHub App nor a live provider credential is supplied.

## Web provider connections

- Overview shortcuts expose GitHub and Backend Access on desktop and mobile; the sidebar version matches 0.3.0.
- GitHub web import accepts a fine-grained PAT only, verifies the account and selected repository, then reads pinned tree/blob data through the shared bounded graph importer. No token or source body is persisted by this flow.
- Supabase and Firebase offer one-shot project metadata token forms in web and desktop. Browser access depends on provider CORS. Scope is user-selected; DevAtlas requests GET only, and cannot infer the privileges of a supplied token.
- Production CSP restricts scripts and connection origins. No OAuth client secret is bundled. True browser OAuth sign-in remains pending registration and a secure callback; no live private repository or backend authorization has been tested.

## Desktop download and launch waitlist

- Responsive footer with verified v0.3.0 Windows x64 download and GitHub release links.
- Optional email signup with explicit consent, separate restricted Supabase table and server endpoint (no modifications to the master backend or existing tables).
- Database consent, duplicate handling, RLS/grant isolation verified with a rolled-back synthetic signup; new signups remain unverified until a separate confirmation and unsubscribe system is configured.
- Existing and new frontend tests: 178 passing; production build succeeds. No automatic email delivery.


## Product landing and terminal distribution

- Public GitHub Pages landing opens with a dark animated example trace produced by the real analyzer, three core feature descriptions, and immediate workspace/download controls. The animation can be paused and respects reduced motion.
- Existing Windows x64 GitHub Release v0.3.0 and published SHA-256 checksum retained; unsigned installer warning explained without advising security bypass.
- Pages CI packages a versioned Node.js CLI tarball for local browser workspace and MCP. It includes a loopback-only static web server, not native Electron provider features. See [installation guide](docs/INSTALLATION.md).
- Full-stack Atlas adds a dark-view switch, semantic layer accents and an evidence-linked bounded focused path. Actual runtime behavior is not inferred from colors or paths.
